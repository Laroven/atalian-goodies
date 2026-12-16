import "server-only";
import type { Session } from "../auth/accounts";
import { withUser } from "../db";

export type StatFilters = { from: string; to: string; regionId?: string; agencyId?: string; categoryId?: string; productId?: string; status?: string };
/** Indicateurs calculés sur les commandes visibles par l'utilisateur : la RLS borne d'office un responsable à sa région. */
export const dashboard = (s: Session, f: StatFilters) => withUser(s, async (tx) => {
  const span = Math.round((Date.parse(f.to) - Date.parse(f.from)) / 86400000) + 1, unit = span > 100 ? "month" : span > 31 ? "week" : "day";
  const scope = tx`${f.regionId ? tx`and o.region_id = ${f.regionId}` : tx``} ${f.agencyId ? tx`and o.agency_id = ${f.agencyId}` : tx``} ${f.status ? tx`and o.status = ${f.status}` : tx``}
    ${f.productId ? tx`and exists (select 1 from order_items x where x.order_id = o.id and x.product_id = ${f.productId})` : tx``}
    ${f.categoryId ? tx`and exists (select 1 from order_items x join products p on p.id = x.product_id join categories c on c.id = p.category_id where x.order_id = o.id and (c.id = ${f.categoryId} or c.parent_id = ${f.categoryId}))` : tx``}`;
  const period = tx`o.placed_at >= ${f.from}::date and o.placed_at < ${f.to}::date + 1 ${scope}`;
  // Dépense = lignes ni annulées ni refusées, hors livraison et hors taxes.
  const spend = tx`(select coalesce(sum(i.line_cents), 0) from order_items i where i.order_id = o.id and i.status not in ('cancelled','rejected'))`;
  const [k] = await tx<{ orders: number; spend: number; basket: number; pending: number; approvals: number; shipping: number; days: number | null }[]>`select count(*)::int orders, coalesce(sum(x.s), 0)::bigint spend, coalesce(avg(x.s) filter (where x.s > 0), 0)::bigint basket,
      count(*) filter (where o.status in ('received','validated','preparing','sourcing','in_production','ready'))::int pending, count(*) filter (where o.status in ('pending_approval','changes_requested'))::int approvals,
      count(*) filter (where o.status in ('shipped','partially_shipped'))::int shipping, avg(extract(epoch from (h.at - o.placed_at)) / 86400)::float8 days
    from orders o cross join lateral (select ${spend} s) x left join lateral (select min(at) at from order_status_history h where h.order_id = o.id and h.to_status = 'shipped') h on true where ${period}`;
  const [prev] = await tx<{ orders: number; spend: number }[]>`select count(*)::int orders, coalesce(sum(${spend}), 0)::bigint spend from orders o where o.placed_at >= ${f.from}::date - ${span}::int and o.placed_at < ${f.from}::date ${scope}`;
  const series = await tx<{ at: string; orders: number; spend: number }[]>`select d::date::text at, count(o.id)::int orders, coalesce(sum(case when o.id is null then 0 else ${spend} end), 0)::bigint spend
    from generate_series(date_trunc(${unit}, ${f.from}::date::timestamp), ${f.to}::date::timestamp, ${"1 " + unit}::interval) d left join orders o on date_trunc(${unit}, o.placed_at::timestamp) = d and ${period} group by d order by d`;
  const by = (label: ReturnType<typeof tx>, join: ReturnType<typeof tx>) => tx<{ label: string; spend: number; orders: number }[]>`select ${label} label, sum(${spend})::bigint spend, count(*)::int orders from orders o ${join} where ${period} group by 1 order by 2 desc limit 10`;
  return { unit, kpi: k!, prev: prev!, series,
    regions: await by(tx`coalesce(r.name, 'Sans région')`, tx`left join regions r on r.id = o.region_id`), agencies: await by(tx`coalesce(a.name, 'Sans agence')`, tx`left join agencies a on a.id = o.agency_id`),
    products: await tx<{ label: string; units: number; spend: number }[]>`select i.name label, sum(i.quantity)::int units, sum(i.line_cents)::bigint spend from order_items i join orders o on o.id = i.order_id where ${period} and i.status not in ('cancelled','rejected') group by 1 order by 3 desc limit 8` };
});
export const stockAlerts = (s: Session) => withUser(s, (tx) => tx<{ id: string; name: string; label: string; sku: string; available: number; threshold: number }[]>`select v.id, p.name, v.label, v.sku, sum(i.physical - i.reserved)::int available, sum(i.alert_threshold)::int threshold from inventory i join product_variants v on v.id = i.variant_id join products p on p.id = v.product_id
  where p.status <> 'archived' group by v.id, p.name, v.label, v.sku having sum(i.physical - i.reserved) <= sum(i.alert_threshold) order by 5, 2 limit 50`);
export const listStock = (s: Session, f: { q?: string; alert?: boolean }) => withUser(s, (tx) => tx<{ variantId: string; warehouseId: string; warehouse: string; sku: string; name: string; label: string; physical: number; reserved: number; available: number; incoming: number; threshold: number }[]>`
  select i.variant_id "variantId", i.warehouse_id "warehouseId", w.name warehouse, v.sku, p.name, v.label, i.physical, i.reserved, i.physical - i.reserved available, i.alert_threshold threshold,
    app.incoming(i.variant_id, i.warehouse_id) incoming
  from inventory i join warehouses w on w.id = i.warehouse_id join product_variants v on v.id = i.variant_id join products p on p.id = v.product_id
  where true ${f.q ? tx`and (p.search_text like '%' || app.norm(${f.q}) || '%' or v.sku ilike ${"%" + f.q + "%"})` : tx``} ${f.alert ? tx`and i.physical - i.reserved <= i.alert_threshold` : tx``} order by p.name, v.position, w.name`);
export const listMovements = (s: Session) => withUser(s, (tx) => tx<{ id: number; at: Date; type: string; physical: number; reserved: number; reason: string | null; actor: string; name: string; sku: string; warehouse: string }[]>`select m.id, m.at, m.type, m.delta_physical physical, m.delta_reserved reserved, m.reason, m.actor_label actor, p.name || ' — ' || v.label name, v.sku, w.name warehouse
  from inventory_movements m join product_variants v on v.id = m.variant_id join products p on p.id = v.product_id join warehouses w on w.id = m.warehouse_id order by m.at desc, m.id desc limit 150`);
export type Replenishment = { id: string; number: string; supplier: string | null; warehouse: string; status: string; expectedAt: string | null; notes: string | null; createdAt: Date; items: { id: string; name: string; ordered: number; received: number }[] };
export const listReplenishments = (s: Session) => withUser(s, (tx) => tx<Replenishment[]>`select r.id, r.number, f.name supplier, w.name warehouse, r.status, r.expected_at::text "expectedAt", r.notes, r.created_at "createdAt", (select jsonb_agg(jsonb_build_object('id', i.id, 'name', p.name || ' — ' || v.label, 'ordered', i.quantity_ordered, 'received', i.quantity_received)) from replenishment_items i join product_variants v on v.id = i.variant_id join products p on p.id = v.product_id where i.replenishment_id = r.id) items
  from replenishments r left join suppliers f on f.id = r.supplier_id join warehouses w on w.id = r.warehouse_id order by r.created_at desc limit 200`);
