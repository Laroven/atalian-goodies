-- Palmarès agrégé : lisible par tout membre sans ouvrir l'accès aux commandes d'autrui.
create or replace function app.top_products(n int) returns setof uuid language sql stable security definer set search_path = public as $$
  select oi.product_id from order_items oi join orders o on o.id = oi.order_id join products p on p.id = oi.product_id
  where o.organization_id = app.org() and o.placed_at > now() - interval '12 months' and oi.status not in ('cancelled','rejected') and p.status = 'approved' and p.is_visible
  group by oi.product_id order by count(*) desc, sum(oi.quantity) desc limit n $$;
grant execute on function app.top_products(int) to app_user, app_service;
-- Quantités attendues : visibles par qui consulte les stocks, sans accès aux commandes fournisseurs.
create or replace function app.incoming(vid uuid, wid uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(i.quantity_ordered - i.quantity_received), 0)::int from replenishment_items i join replenishments r on r.id = i.replenishment_id
  where i.variant_id = vid and r.warehouse_id = wid and r.organization_id = app.org() and r.status in ('ordered','partially_received') $$;
grant execute on function app.incoming(uuid, uuid) to app_user, app_service;
