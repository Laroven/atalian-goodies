-- Catalogue, RSE, tarifs, stocks, approvisionnements.
create table categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  parent_id uuid references categories,
  slug text not null, name text not null, description text,
  position int not null default 0, requires_approval boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(), unique (organization_id, slug)
);
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  name text not null, contact_name text, email text, phone text, notes text,
  is_active boolean not null default true, is_demo boolean not null default false,
  created_at timestamptz not null default now(), unique (organization_id, name)
);
create table products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  category_id uuid not null references categories,
  ref text not null, slug text not null, name text not null,
  short_description text not null default '', description text not null default '',
  characteristics jsonb not null default '[]', dimensions text, marking text,
  status text not null default 'draft' check (status in ('draft','pending_review','approved','rejected','archived')),
  is_visible boolean not null default true,
  supply_mode text not null default 'stock' check (supply_mode in ('stock','stock_reserved','made_to_order','supplier','preorder')),
  min_quantity int not null default 1 check (min_quantity > 0),
  order_multiple int not null default 1 check (order_multiple > 0),
  packaging_unit text,
  lead_min_days int not null default 3 check (lead_min_days >= 0),
  lead_max_days int not null default 5,
  requires_approval boolean,           -- null = hérite de la catégorie
  is_customizable boolean not null default false,
  is_kit boolean not null default false,
  is_featured boolean not null default false, is_new boolean not null default false,
  shipping_info text, synonyms text not null default '',
  position int not null default 0, is_demo boolean not null default false,
  search_text text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (organization_id, ref), unique (organization_id, slug),
  check (lead_max_days >= lead_min_days), check (min_quantity % order_multiple = 0)
);
create index on products (organization_id, status, is_visible);
create index on products (category_id);
create index on products using gin (search_text gin_trgm_ops);
create trigger touch before update on products for each row execute function app.touch();

create table product_costs (  -- interne Fanystyle : jamais lisible côté client (RLS)
  product_id uuid primary key references products on delete cascade,
  supplier_id uuid references suppliers, supplier_ref text,
  purchase_price_cents int check (purchase_price_cents >= 0), notes text
);
create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  sku text not null unique, label text not null,
  color_name text, color_hex text check (color_hex ~ '^#[0-9A-Fa-f]{6}$'), size_label text,
  price_delta_cents int not null default 0, position int not null default 0,
  is_active boolean not null default true
);
create index on product_variants (product_id);
create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  color_name text, storage_path text not null, alt text not null, position int not null default 0
);
create index on product_images (product_id);
create table product_documents (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  kind text not null check (kind in ('technical','rse_evidence','bat','certificate')),
  title text not null, file_id uuid references files, is_client_visible boolean not null default true,
  is_demo boolean not null default false, created_at timestamptz not null default now()
);
create index on product_documents (product_id);
create table sustainability_criteria (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  code text not null, label text not null, description text, is_active boolean not null default true,
  unique (organization_id, code)
);
create table product_criteria (
  product_id uuid not null references products on delete cascade,
  criterion_id uuid not null references sustainability_criteria on delete cascade,
  primary key (product_id, criterion_id)
);
create table product_sustainability (
  product_id uuid primary key references products on delete cascade,
  main_materials text not null default '', recycled_percent int check (recycled_percent between 0 and 100),
  recycled_justification text, origin_country text, packaging text, durability text,
  verified_at date, verified_by uuid references profiles, next_review_at date, review_note text
);
create table product_certifications (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  name text not null, certificate_number text, issuer text, valid_until date,
  document_id uuid references product_documents on delete set null, is_verified boolean not null default false,
  check (not is_verified or (certificate_number is not null and document_id is not null))
);
create table price_tiers (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  min_qty int not null check (min_qty > 0), unit_price_cents int not null check (unit_price_cents >= 0),
  unique (product_id, min_qty)
);
create table kits (product_id uuid primary key references products on delete cascade, audience text, notes text);
create table kit_items (
  id uuid primary key default gen_random_uuid(),
  kit_product_id uuid not null references kits on delete cascade,
  variant_id uuid not null references product_variants, quantity int not null check (quantity > 0),
  unique (kit_product_id, variant_id)
);
create table search_synonyms (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, term text not null, synonyms text not null,
  unique (organization_id, term)
);

create or replace function app.product_search_text() returns trigger language plpgsql as $$
begin
  new.search_text := app.norm(concat_ws(' ', new.name, new.ref, new.short_description, new.synonyms, new.marking,
    (select c.name from public.categories c where c.id = new.category_id)));
  return new;
end $$;
create trigger search_text before insert or update on products for each row execute function app.product_search_text();

-- Règle client : aucun produit validé (donc publiable) sans dossier RSE justifié et daté.
create or replace function app.guard_product_approval() returns trigger language plpgsql as $$
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    if not exists (select 1 from public.product_sustainability s where s.product_id = new.id and s.verified_at is not null and s.main_materials <> '')
       or not exists (select 1 from public.product_documents d where d.product_id = new.id and d.kind in ('rse_evidence','certificate')) then
      raise exception 'Validation impossible : dossier RSE incomplet (matières, date de vérification et au moins un justificatif requis)' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger guard_approval before insert or update of status on products for each row execute function app.guard_product_approval();

create table warehouses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, code text not null, name text not null,
  is_active boolean not null default true, unique (organization_id, code)
);
create table inventory (
  variant_id uuid not null references product_variants on delete restrict,
  warehouse_id uuid not null references warehouses,
  physical int not null default 0 check (physical >= 0),
  reserved int not null default 0 check (reserved >= 0),
  alert_threshold int not null default 0 check (alert_threshold >= 0),
  updated_at timestamptz not null default now(),
  primary key (variant_id, warehouse_id),
  constraint pas_de_survente check (reserved <= physical)
);
create trigger touch before update on inventory for each row execute function app.touch();
create table replenishments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, number text not null unique,
  supplier_id uuid not null references suppliers, warehouse_id uuid not null references warehouses,
  status text not null default 'draft' check (status in ('draft','ordered','partially_received','received','cancelled')),
  expected_at date, notes text, created_by uuid references profiles, created_at timestamptz not null default now()
);
create table replenishment_items (
  id uuid primary key default gen_random_uuid(),
  replenishment_id uuid not null references replenishments on delete cascade,
  variant_id uuid not null references product_variants,
  quantity_ordered int not null check (quantity_ordered > 0),
  quantity_received int not null default 0 check (quantity_received >= 0),
  check (quantity_received <= quantity_ordered)
);
create index on replenishment_items (variant_id);

create table product_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  kind text not null check (kind in ('missing_product','customization')),
  user_id uuid not null references profiles, region_id uuid references regions,
  product_id uuid references products, title text not null, description text not null default '',
  quantity int check (quantity > 0), wanted_at date, link text, file_id uuid references files,
  status text not null default 'new' check (status in ('new','analysis','sourcing','accepted','added','refused','archived')),
  answer text, draft_product_id uuid references products on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create trigger touch before update on product_requests for each row execute function app.touch();
create table search_gaps (   -- regroupement des recherches infructueuses similaires
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, label text not null, normalized text not null,
  occurrences int not null default 0, status text not null default 'new' check (status in ('new','in_progress','resolved','ignored')),
  first_seen_at timestamptz not null default now(), last_seen_at timestamptz not null default now(),
  unique (organization_id, normalized)
);
create table search_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references organizations, gap_id uuid references search_gaps on delete cascade,
  term text not null, normalized text not null, region_id uuid references regions,
  visitor_hash text not null, day date not null default current_date, created_at timestamptz not null default now(),
  unique (organization_id, normalized, visitor_hash, day)   -- une recherche répétée le même jour compte une fois
);
