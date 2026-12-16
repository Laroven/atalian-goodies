-- Favoris, panier, commandes, validations, stocks liés, livraisons, facturation, notifications.
create table favorites (
  user_id uuid not null references profiles on delete cascade, product_id uuid not null references products on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, product_id)
);
create table addresses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  kind text not null check (kind in ('hq','region','agency','other')),
  region_id uuid references regions, agency_id uuid references agencies,
  label text not null, recipient text, line1 text not null, line2 text, postal_code text not null, city text not null,
  country text not null default 'France', is_authorized boolean not null default true,
  created_at timestamptz not null default now()
);
create table shipping_methods (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, name text not null, description text,
  fee_cents int not null check (fee_cents >= 0), free_from_cents int, 
  lead_min_days int not null default 2, lead_max_days int not null default 4,
  position int not null default 0, is_active boolean not null default true
);
create table billing_entities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, legal_entity_id uuid references legal_entities,
  name text not null, region_id uuid references regions, agency_id uuid references agencies,
  line1 text not null default '', postal_code text not null default '', city text not null default '',
  vat_number text, is_default boolean not null default false, is_active boolean not null default true,
  unique (organization_id, name)
);
create table carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade, organization_id uuid not null references organizations,
  updated_at timestamptz not null default now(), unique (user_id, organization_id)
);
create table cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references carts on delete cascade, variant_id uuid not null references product_variants on delete cascade,
  quantity int not null check (quantity > 0 and quantity <= 100000),
  customization jsonb, artwork_file_id uuid references files, created_at timestamptz not null default now()
);
create unique index on cart_items (cart_id, variant_id) where customization is null;

create table orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, number text not null unique,
  user_id uuid not null references profiles, requester_name text not null,
  region_id uuid references regions, agency_id uuid references agencies, cost_center_id uuid references cost_centers,
  legal_entity_id uuid references legal_entities, billing_entity_id uuid references billing_entities,
  status text not null, mixed_policy text not null check (mixed_policy in ('split','block')),
  has_approval boolean not null default false,
  ship_to jsonb not null, bill_to jsonb not null, shipping_method jsonb not null,
  internal_ref text, comment text,
  subtotal_cents int not null check (subtotal_cents >= 0), discount_cents int not null default 0 check (discount_cents >= 0),
  shipping_cents int not null check (shipping_cents >= 0), vat_bp int not null check (vat_bp >= 0),
  vat_cents int not null check (vat_cents >= 0), total_cents int not null,
  billing_status text not null default 'to_bill' check (billing_status in ('to_bill','in_batch','invoiced','not_billable')),
  idempotency_key uuid not null, is_demo boolean not null default false,
  placed_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key),
  check (total_cents = subtotal_cents - discount_cents + shipping_cents + vat_cents)
);
create index on orders (organization_id, placed_at desc);
create index on orders (user_id, placed_at desc);
create index on orders (region_id);
create trigger touch before update on orders for each row execute function app.touch();

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders, product_id uuid not null references products, variant_id uuid not null references product_variants,
  product_ref text not null, sku text not null, name text not null, variant_label text not null, image_path text,
  unit_price_cents int not null check (unit_price_cents >= 0), quantity int not null check (quantity > 0),
  line_cents int not null, supply_mode text not null, requires_approval boolean not null default false,
  components jsonb not null default '[]',   -- composition figée d'un kit
  lead_min_days int not null, lead_max_days int not null,
  quantity_shipped int not null default 0, 
  status text not null, position int not null default 0,
  check (line_cents = unit_price_cents * quantity), check (quantity_shipped between 0 and quantity)
);
create index on order_items (order_id);
create index on order_items (product_id);
create index on order_items (status);

create table order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders, order_item_id uuid references order_items,
  from_status text, to_status text not null, actor_id uuid references profiles, actor_label text not null,
  comment text, at timestamptz not null default now()
);
create index on order_status_history (order_id, at);

create table artwork_versions (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references order_items, version_no int not null,
  file_id uuid references files, sha256 text, customization jsonb not null default '{}',
  created_by uuid not null references profiles, created_at timestamptz not null default now(), unique (order_item_id, version_no)
);
create table approval_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, order_item_id uuid not null unique references order_items,
  status text not null default 'pending' check (status in ('pending','changes_requested','approved','rejected')),
  current_version_id uuid not null references artwork_versions,
  approved_version_id uuid references artwork_versions, approved_sha256 text,
  decided_by uuid references profiles, decided_at timestamptz,
  created_at timestamptz not null default now(),
  -- une approbation porte toujours sur la version courante : la remplacer l'invalide
  constraint approbation_coherente check (status <> 'approved' or (approved_version_id is not null and approved_version_id = current_version_id and decided_by is not null))
);
create index on approval_requests (organization_id, status);
create table approval_history (
  id bigint generated always as identity primary key,
  approval_request_id uuid not null references approval_requests,
  action text not null check (action in ('submitted','resubmitted','approved','rejected','changes_requested','invalidated')),
  actor_id uuid references profiles, actor_label text not null, comment text,
  artwork_version_id uuid references artwork_versions, at timestamptz not null default now(),
  check (action not in ('rejected','changes_requested') or length(trim(coalesce(comment,''))) > 0)
);

-- Dernier rempart : une ligne soumise à validation ne peut pas avancer sans approbation, quel que soit le code appelant.
create or replace function app.guard_order_item() returns trigger language plpgsql as $$
begin
  if (new.unit_price_cents, new.quantity, new.line_cents, new.product_ref, new.sku, new.name, new.requires_approval, new.components)
     is distinct from (old.unit_price_cents, old.quantity, old.line_cents, old.product_ref, old.sku, old.name, old.requires_approval, old.components) then
    raise exception 'Ligne de commande figée : prix, quantités et références sont immuables' using errcode = 'P0001';
  end if;
  if new.requires_approval and new.status is distinct from old.status
     and new.status in ('validated','preparing','sourcing','in_production','ready','partially_shipped','shipped','delivered')
     and not exists (select 1 from public.approval_requests a where a.order_item_id = new.id and a.status = 'approved') then
    raise exception 'Validation communication requise avant traitement de cette ligne' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard before update on order_items for each row execute function app.guard_order_item();
create or replace function app.guard_order() returns trigger language plpgsql as $$
begin
  if (new.subtotal_cents, new.discount_cents, new.shipping_cents, new.vat_bp, new.vat_cents, new.total_cents, new.number, new.user_id, new.organization_id, new.ship_to, new.bill_to)
     is distinct from (old.subtotal_cents, old.discount_cents, old.shipping_cents, old.vat_bp, old.vat_cents, old.total_cents, old.number, old.user_id, old.organization_id, old.ship_to, old.bill_to) then
    raise exception 'Commande figée : montants et informations de facturation sont immuables' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard before update on orders for each row execute function app.guard_order();

create table stock_reservations (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references order_items, variant_id uuid not null, warehouse_id uuid not null,
  quantity int not null check (quantity >= 0), -- reste réservé
  status text not null default 'active' check (status in ('active','consumed','released')),
  created_at timestamptz not null default now(),
  foreign key (variant_id, warehouse_id) references inventory
);
create index on stock_reservations (order_item_id);
create table inventory_movements (
  id bigint generated always as identity primary key,
  organization_id uuid not null references organizations,
  variant_id uuid not null references product_variants, warehouse_id uuid not null references warehouses,
  type text not null check (type in ('receipt','issue','reserve','release','adjustment','count','return')),
  delta_physical int not null default 0, delta_reserved int not null default 0,
  reason text, order_id uuid references orders, replenishment_id uuid references replenishments,
  actor_id uuid references profiles, actor_label text not null, at timestamptz not null default now()
);
create index on inventory_movements (organization_id, at desc);
create index on inventory_movements (variant_id, at desc);

create table shipments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, order_id uuid not null references orders,
  number text not null unique, carrier text, tracking_number text, tracking_url text,
  status text not null default 'shipped' check (status in ('shipped','delivered')),
  shipped_at timestamptz not null default now(), delivered_at timestamptz, created_by uuid references profiles
);
create index on shipments (order_id);
create table shipment_items (
  shipment_id uuid not null references shipments on delete cascade, order_item_id uuid not null references order_items,
  quantity int not null check (quantity > 0), primary key (shipment_id, order_item_id)
);

create table billing_batches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, number text not null unique,
  scope text not null check (scope in ('national','region','agency','legal_entity','cost_center','order')),
  scope_label text not null, period_start date not null, period_end date not null,
  status text not null default 'draft' check (status in ('draft','validated','exported','invoiced','cancelled')),
  net_cents int not null, vat_cents int not null, total_cents int not null,
  created_by uuid references profiles, created_at timestamptz not null default now()
);
create table billing_batch_orders (
  batch_id uuid not null references billing_batches on delete cascade,
  order_id uuid not null unique references orders,   -- une commande ne peut figurer que dans un seul regroupement
  net_cents int not null, vat_cents int not null, total_cents int not null, primary key (batch_id, order_id)
);
create table invoice_references (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, batch_id uuid not null references billing_batches,
  external_number text not null, issued_at date not null, file_id uuid references files,
  created_by uuid references profiles, created_at timestamptz not null default now(), unique (organization_id, external_number)
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations, user_id uuid not null references profiles on delete cascade,
  type text not null, title text not null, body text not null default '', link text,
  read_at timestamptz, created_at timestamptz not null default now()
);
create index on notifications (user_id, created_at desc);
create table notification_preferences (
  user_id uuid not null references profiles on delete cascade, type text not null,
  in_app boolean not null default true, email boolean not null default true, primary key (user_id, type)
);
create table notification_rules (   -- destinataires par événement, au-delà de l'intéressé
  organization_id uuid not null references organizations, event text not null, role_key text not null references roles(key),
  primary key (organization_id, event, role_key)
);
create table email_outbox (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations, dedupe_key text not null unique,
  recipient text not null, template text not null, subject text not null, html text not null, 
  status text not null default 'pending' check (status in ('pending','sent','failed','captured')),
  attempts int not null default 0, last_error text, created_at timestamptz not null default now(), sent_at timestamptz
);
do $$ declare t text; begin
  foreach t in array array['order_status_history','approval_history','inventory_movements','artwork_versions'] loop
    execute format('create trigger append_only before update or delete on %I for each row execute function app.append_only()', t);
  end loop;
end $$;
