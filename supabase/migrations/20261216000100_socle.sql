-- Socle : extensions, schéma utilitaire, organisations, identités, rôles.
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
create extension if not exists unaccent;
create schema if not exists app;

-- Deux rôles d'exécution distincts du propriétaire du schéma :
--   app_user    : soumis à la RLS, utilisé pour toutes les requêtes faites au nom d'un utilisateur ;
--   app_service : réservé aux services serveur (authentification, réservations de stock, notifications).
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'app_user') then create role app_user login nobypassrls; end if;
  if not exists (select 1 from pg_roles where rolname = 'app_service') then create role app_service login bypassrls; end if;
end $$;

-- Normalisation de recherche : minuscules, sans accents, ponctuation réduite.
create or replace function app.norm(t text) returns text language sql immutable parallel safe as
$$ select trim(regexp_replace(lower(public.unaccent('public.unaccent'::regdictionary, coalesce(t, ''))), '[^a-z0-9]+', ' ', 'g')) $$;

create or replace function app.touch() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;
create or replace function app.append_only() returns trigger language plpgsql as
$$ begin raise exception 'Table % en ajout seul : modification interdite', tg_table_name using errcode = 'P0001'; end $$;

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null, slug text not null unique,
  kind text not null check (kind in ('client','provider')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table legal_entities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  name text not null, registration_number text, vat_number text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(), unique (organization_id, name)
);
create table regions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  code text not null, name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(), unique (organization_id, code)
);
create table agencies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  region_id uuid not null references regions,
  legal_entity_id uuid references legal_entities,
  code text not null, name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(), unique (organization_id, code)
);
create index on agencies (region_id);
create table cost_centers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  agency_id uuid references agencies,
  code text not null, name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(), unique (organization_id, code)
);

create table profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  email text not null, username text not null,
  full_name text not null, job_title text, phone text,
  status text not null default 'invited' check (status in ('invited','active','disabled')),
  is_demo boolean not null default false,
  last_login_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index on profiles (lower(email));
create unique index on profiles (lower(username));
create trigger touch before update on profiles for each row execute function app.touch();

create table permissions (key text primary key, label text not null, domain text not null);
create table roles (
  id uuid primary key default gen_random_uuid(),
  key text not null unique, name text not null, description text,
  side text not null check (side in ('client','provider')),
  is_admin boolean not null default false
);
create table role_permissions (
  role_id uuid not null references roles on delete cascade,
  permission_key text not null references permissions on delete cascade,
  primary key (role_id, permission_key)
);
-- Un utilisateur agit dans une organisation cliente via une appartenance : c'est la frontière d'isolation.
create table memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  organization_id uuid not null references organizations,
  role_id uuid not null references roles,
  region_id uuid references regions, agency_id uuid references agencies, cost_center_id uuid references cost_centers,
  created_at timestamptz not null default now(), unique (user_id, organization_id)
);
create index on memberships (organization_id, role_id);

-- Authentification : accessible à app_service uniquement.
create table local_credentials (
  user_id uuid primary key references profiles on delete cascade,
  password_hash text not null, updated_at timestamptz not null default now()
);
create table mfa_factors (
  user_id uuid primary key references profiles on delete cascade,
  secret_encrypted text not null, confirmed_at timestamptz, last_counter bigint,
  created_at timestamptz not null default now()
);
create table sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  user_id uuid not null references profiles on delete cascade,
  organization_id uuid not null references organizations,
  mfa_verified boolean not null default false,
  user_agent text,
  created_at timestamptz not null default now(), last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on sessions (user_id);
create table auth_tokens (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('invite','reset')),
  token_hash text not null unique,
  user_id uuid not null references profiles on delete cascade,
  expires_at timestamptz not null, used_at timestamptz, created_at timestamptz not null default now()
);
-- Compteur générique de limitation (connexion, réinitialisation, envois de fichiers, recherche…).
create table rate_events (
  id bigint generated always as identity primary key,
  bucket text not null, key_hash text not null, at timestamptz not null default now()
);
create index on rate_events (bucket, key_hash, at);

create table audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid references organizations,
  actor_id uuid references profiles on delete set null, actor_label text not null,
  action text not null, entity text not null, entity_id text,
  data jsonb not null default '{}', at timestamptz not null default now()
);
create index on audit_logs (organization_id, at desc);
create index on audit_logs (entity, entity_id);
create trigger append_only before update or delete on audit_logs for each row execute function app.append_only();

create table site_settings (
  organization_id uuid not null references organizations, key text not null,
  value jsonb not null, updated_at timestamptz not null default now(), updated_by uuid references profiles,
  primary key (organization_id, key)
);
create table content_blocks (
  organization_id uuid not null references organizations, key text not null,
  data jsonb not null, updated_at timestamptz not null default now(), updated_by uuid references profiles,
  primary key (organization_id, key)
);
create table counters (
  organization_id uuid not null references organizations, key text not null, year int not null,
  value int not null default 0, primary key (organization_id, key, year)
);
-- Numérotation lisible et sans collision : le verrou de ligne sérialise les demandes concurrentes.
create or replace function app.next_number(org uuid, prefix text) returns text language plpgsql as $$
declare y int := extract(year from now()); v int;
begin
  insert into public.counters as c values (org, prefix, y, 1)
  on conflict (organization_id, key, year) do update set value = c.value + 1 returning value into v;
  return prefix || '-' || y || '-' || lpad(v::text, 5, '0');
end $$;

create table files (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  kind text not null check (kind in ('artwork','request','product_document','invoice','product_image')),
  storage_path text not null unique, original_name text not null, mime text not null,
  size_bytes int not null check (size_bytes > 0), sha256 text not null,
  scan_status text not null default 'unscanned' check (scan_status in ('unscanned','clean','quarantined')),
  uploaded_by uuid references profiles, is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
