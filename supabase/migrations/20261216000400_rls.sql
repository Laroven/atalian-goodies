-- Row Level Security. Le contexte (utilisateur, organisation) est posé par le serveur dans chaque transaction.
-- Passage à Supabase Auth : app.uid() pourra aussi lire auth.uid() sans modifier les politiques.
create or replace function app.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;
create or replace function app.org() returns uuid language sql stable as $$ select nullif(current_setting('app.org_id', true), '')::uuid $$;
create or replace function app.can(p text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m join profiles u on u.id = m.user_id and u.status = 'active'
    join role_permissions rp on rp.role_id = m.role_id
    where m.user_id = app.uid() and m.organization_id = app.org() and rp.permission_key = p) $$;
create or replace function app.is_member() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m join profiles u on u.id = m.user_id and u.status = 'active' where m.user_id = app.uid() and m.organization_id = app.org()) $$;
create or replace function app.my_region() returns uuid language sql stable security definer set search_path = public as $$
  select region_id from memberships where user_id = app.uid() and organization_id = app.org() $$;
create or replace function app.sees_order(o orders) returns boolean language sql stable security definer set search_path = public as $$
  select o.organization_id = app.org() and (
    (o.user_id = app.uid() and app.can('orders.view_own')) or app.can('orders.view_all')
    or (app.can('orders.view_region') and o.region_id = app.my_region())
    or (app.can('approvals.review') and o.has_approval)) $$;
create or replace function app.sees_order_id(oid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select app.sees_order(o) from orders o where o.id = oid), false) $$;
create or replace function app.sees_product(pid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.organization_id = app.org() and ((p.status = 'approved' and p.is_visible and app.can('catalog.view')) or app.can('catalog.manage') or app.can('sustainability.review')) from products p where p.id = pid), false) $$;
create or replace function app.product_org(pid uuid) returns uuid language sql stable security definer set search_path = public as $$ select organization_id from products where id = pid $$;

do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
  -- (table, condition de lecture, condition d'écriture) ; null = aucun accès pour app_user.
  for r in select * from (values
    ('organizations', 'id = app.org() and app.is_member()', null),
    ('legal_entities', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''structure.manage'')'),
    ('regions', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''structure.manage'')'),
    ('agencies', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''structure.manage'')'),
    ('cost_centers', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''structure.manage'')'),
    ('addresses', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''structure.manage'')'),
    ('billing_entities', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''billing.manage'')'),
    ('shipping_methods', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''settings.manage'')'),
    ('permissions', 'app.is_member()', null),
    ('roles', 'app.is_member()', null),
    ('role_permissions', 'app.is_member()', null),
    ('audit_logs', 'organization_id = app.org() and app.can(''audit.view'')', null),
    ('site_settings', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''settings.manage'')'),
    ('content_blocks', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''content.manage'')'),
    ('categories', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''catalog.manage'')'),
    ('suppliers', 'organization_id = app.org() and app.can(''suppliers.manage'')', 'organization_id = app.org() and app.can(''suppliers.manage'')'),
    ('products', 'app.sees_product(id) or (organization_id = app.org() and app.can(''catalog.manage''))', 'organization_id = app.org() and (app.can(''catalog.manage'') or app.can(''sustainability.review''))'),
    ('product_costs', 'app.product_org(product_id) = app.org() and app.can(''catalog.costs'')', 'app.product_org(product_id) = app.org() and app.can(''catalog.costs'')'),
    ('product_variants', 'app.sees_product(product_id)', 'app.product_org(product_id) = app.org() and app.can(''catalog.manage'')'),
    ('product_images', 'app.sees_product(product_id)', 'app.product_org(product_id) = app.org() and app.can(''catalog.manage'')'),
    ('price_tiers', 'app.sees_product(product_id)', 'app.product_org(product_id) = app.org() and app.can(''catalog.manage'')'),
    ('kits', 'app.sees_product(product_id)', 'app.product_org(product_id) = app.org() and app.can(''catalog.manage'')'),
    ('kit_items', 'app.sees_product(kit_product_id)', 'app.product_org(kit_product_id) = app.org() and app.can(''catalog.manage'')'),
    ('product_documents', 'app.sees_product(product_id) and (is_client_visible or app.can(''catalog.manage'') or app.can(''sustainability.review''))', 'app.product_org(product_id) = app.org() and (app.can(''catalog.manage'') or app.can(''sustainability.review''))'),
    ('product_sustainability', 'app.sees_product(product_id)', 'app.product_org(product_id) = app.org() and (app.can(''catalog.manage'') or app.can(''sustainability.review''))'),
    ('product_certifications', 'app.sees_product(product_id) and (is_verified or app.can(''catalog.manage'') or app.can(''sustainability.review''))', 'app.product_org(product_id) = app.org() and (app.can(''catalog.manage'') or app.can(''sustainability.review''))'),
    ('product_criteria', 'app.sees_product(product_id)', 'app.product_org(product_id) = app.org() and (app.can(''catalog.manage'') or app.can(''sustainability.review''))'),
    ('sustainability_criteria', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''sustainability.review'')'),
    ('search_synonyms', 'organization_id = app.org() and app.is_member()', 'organization_id = app.org() and app.can(''catalog.manage'')'),
    ('warehouses', 'organization_id = app.org() and app.can(''stock.view'')', 'organization_id = app.org() and app.can(''stock.manage'')'),
    ('inventory', 'exists (select 1 from warehouses w where w.id = warehouse_id)', null),
    ('inventory_movements', 'organization_id = app.org() and app.can(''stock.view'')', null),
    ('stock_reservations', 'app.can(''stock.view'') and exists (select 1 from warehouses w where w.id = warehouse_id)', null),
    ('replenishments', 'organization_id = app.org() and app.can(''replenishment.manage'')', null),
    ('replenishment_items', 'exists (select 1 from replenishments x where x.id = replenishment_id)', null),
    ('favorites', 'user_id = app.uid()', 'user_id = app.uid() and app.sees_product(product_id)'),
    ('carts', 'user_id = app.uid() and organization_id = app.org()', 'user_id = app.uid() and organization_id = app.org() and app.can(''orders.create'')'),
    ('cart_items', 'exists (select 1 from carts c where c.id = cart_id)', 'exists (select 1 from carts c where c.id = cart_id) and exists (select 1 from product_variants v where v.id = variant_id)'),
    ('orders', 'app.sees_order(orders)', null),
    ('order_items', 'app.sees_order_id(order_id)', null),
    ('order_status_history', 'app.sees_order_id(order_id)', null),
    ('artwork_versions', 'exists (select 1 from order_items i where i.id = order_item_id)', null),
    ('approval_requests', 'exists (select 1 from order_items i where i.id = order_item_id)', null),
    ('approval_history', 'exists (select 1 from approval_requests a where a.id = approval_request_id)', null),
    ('shipments', 'app.sees_order_id(order_id)', null),
    ('shipment_items', 'exists (select 1 from shipments s where s.id = shipment_id)', null),
    ('billing_batches', 'organization_id = app.org() and app.can(''billing.view'')', null),
    ('billing_batch_orders', 'exists (select 1 from billing_batches b where b.id = batch_id)', null),
    ('invoice_references', 'organization_id = app.org() and app.can(''billing.view'')', null),
    ('product_requests', 'organization_id = app.org() and (user_id = app.uid() or app.can(''requests.manage''))', null),
    ('search_gaps', 'organization_id = app.org() and app.can(''searches.view'')', 'organization_id = app.org() and app.can(''searches.view'')'),
    ('notifications', 'user_id = app.uid() and organization_id = app.org()', 'user_id = app.uid() and organization_id = app.org()'),
    ('notification_preferences', 'user_id = app.uid()', 'user_id = app.uid()'),
    ('notification_rules', 'organization_id = app.org() and app.can(''settings.manage'')', 'organization_id = app.org() and app.can(''settings.manage'')'),
    ('email_outbox', 'organization_id = app.org() and app.can(''settings.manage'')', null),
    ('memberships', 'organization_id = app.org() and (user_id = app.uid() or app.can(''users.view'') or (app.can(''users.view_region'') and region_id = app.my_region()))', null),
    ('profiles', 'id = app.uid() or exists (select 1 from memberships m where m.user_id = profiles.id)', null),
    ('files', 'organization_id = app.org() and (uploaded_by = app.uid()
        or (kind in (''product_document'',''product_image'') and (app.can(''catalog.manage'') or exists (select 1 from product_documents d where d.file_id = files.id)))
        or (kind = ''artwork'' and exists (select 1 from artwork_versions v where v.file_id = files.id))
        or (kind = ''request'' and app.can(''requests.manage''))
        or (kind = ''invoice'' and app.can(''billing.view'')))', null)
  ) as t(tbl, rd, wr) loop
    execute format('create policy lecture on public.%I for select to app_user using (%s)', r.tbl, r.rd);
    if r.wr is not null then
      execute format('create policy creation on public.%I for insert to app_user with check (%s)', r.tbl, r.wr);
      execute format('create policy modification on public.%I for update to app_user using (%s) with check (%s)', r.tbl, r.wr, r.wr);
      execute format('create policy suppression on public.%I for delete to app_user using (%s)', r.tbl, r.wr);
    end if;
  end loop;
end $$;

revoke all on all tables in schema public from public;
grant usage on schema public, app to app_user, app_service;
grant select, insert, update, delete on all tables in schema public to app_user, app_service;
grant usage, select on all sequences in schema public to app_user, app_service;
grant execute on all functions in schema app to app_user, app_service;
-- Tables d'authentification et données techniques : hors de portée de app_user, même en lecture.
revoke all on local_credentials, mfa_factors, sessions, auth_tokens, rate_events, search_events, counters from app_user;
-- Journaux : ni modification ni suppression, même pour le service.
revoke update, delete, truncate on audit_logs, order_status_history, approval_history, inventory_movements, artwork_versions from app_user, app_service;

-- Disponibilité : vue consultable par le catalogue sans exposer le détail par entrepôt.
create or replace function app.variant_available(vid uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(i.physical - i.reserved), 0)::int from inventory i join product_variants v on v.id = i.variant_id
  where i.variant_id = vid and app.product_org(v.product_id) = app.org() $$;
create or replace function app.kit_available(pid uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce(min(app.variant_available(k.variant_id) / k.quantity), 0)::int from kit_items k where k.kit_product_id = pid $$;
grant execute on all functions in schema app to app_user, app_service;
