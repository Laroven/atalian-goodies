import "server-only";
import { z } from "zod";
import { DomainError } from "@/domain/errors";
import { amountDue } from "@/domain/pricing";
import type { Session } from "../auth/accounts";
import { withService, withUser, type Tx } from "../db";
import { audit } from "./audit";
import { isBillable } from "./orders";
import { getSetting } from "./settings";

export const batchSchema = z.object({ scope: z.enum(["national", "region", "agency", "legal_entity", "cost_center", "order"]), from: z.iso.date("Date de début attendue."), to: z.iso.date("Date de fin attendue.") })
  .refine((v) => v.from <= v.to, { path: ["to"], message: "La fin doit suivre le début." });
type Billable = { id: string; number: string; placedAt: Date; requester: string; group: string; net: number; vat: number; total: number };

/** Ensemble des commandes facturables, toutes périodes confondues : évite d'oublier une commande ancienne. */
export const billingBacklog = (s: Session) => withUser(s, async (tx) => (await tx<{ n: number; from: string | null; to: string | null }[]>`select count(*)::int n, min(o.placed_at)::date::text "from", max(o.placed_at)::date::text "to" from orders o where o.organization_id = ${s.orgId} and ${isBillable(tx, (await getSetting(tx, s.orgId, "billing")).billableFrom)}`)[0]!);
/** Montant facturable : lignes annulées ou refusées exclues ; montants unitaires toujours issus de la commande figée. */
async function billable(tx: Tx, orgId: string, i: z.output<typeof batchSchema>, lock: boolean): Promise<Billable[]> {
  const { billableFrom } = await getSetting(tx, orgId, "billing");
  const label = { national: tx`'National'`, region: tx`coalesce(r.name, 'Sans région')`, agency: tx`coalesce(a.name, 'Sans agence')`, legal_entity: tx`coalesce(le.name, 'Sans entité')`, cost_center: tx`coalesce(cc.code, 'Sans centre de coût')`, order: tx`o.number` }[i.scope];
  const rows = await tx<{ id: string; number: string; placedAt: Date; requester: string; group: string; lines: number | null; discount: number; shipping: number; vat_bp: number }[]>`
    select o.id, o.number, o.placed_at "placedAt", o.requester_name requester, ${label} "group", o.discount_cents discount, o.shipping_cents shipping, o.vat_bp,
      (select sum(line_cents)::int from order_items x where x.order_id = o.id and x.status not in ('cancelled','rejected')) lines
    from orders o left join regions r on r.id = o.region_id left join agencies a on a.id = o.agency_id left join legal_entities le on le.id = o.legal_entity_id left join cost_centers cc on cc.id = o.cost_center_id
    where o.organization_id = ${orgId} and ${isBillable(tx, billableFrom)} and o.placed_at >= ${i.from}::date and o.placed_at < ${i.to}::date + 1
    order by "group", o.placed_at ${lock ? tx`for update of o` : tx``}`;
  return rows.map((r) => { const { net, vat, total } = amountDue({ active: r.lines, discount: r.discount, shipping: r.shipping, vatBp: r.vat_bp }); return { id: r.id, number: r.number, placedAt: r.placedAt, requester: r.requester, group: r.group, net, vat, total }; });
}
const grouped = (rows: Billable[]) => [...Map.groupBy(rows, (r) => r.group)].map(([label, orders]) => ({ label, orders, net: sum(orders, "net"), vat: sum(orders, "vat"), total: sum(orders, "total") }));
const sum = (r: Billable[], k: "net" | "vat" | "total") => r.reduce((a, x) => a + x[k], 0);

export const previewBatches = (s: Session, i: z.output<typeof batchSchema>) => withUser(s, async (tx) => grouped(await billable(tx, s.orgId, i, false)));
export const createBatches = (s: Session, i: z.output<typeof batchSchema>) => withService(async (tx) => {
  const groups = grouped(await billable(tx, s.orgId, i, true));
  if (!groups.length) throw new DomainError("Aucune commande à facturer sur cette période.");
  for (const g of groups) {
    const [b] = await tx<{ id: string; number: string }[]>`insert into billing_batches (organization_id, number, scope, scope_label, period_start, period_end, net_cents, vat_cents, total_cents, created_by) values (${s.orgId}, app.next_number(${s.orgId}, 'REG'), ${i.scope}, ${g.label}, ${i.from}, ${i.to}, ${g.net}, ${g.vat}, ${g.total}, ${s.userId}) returning id, number`;
    for (const o of g.orders) await tx`insert into billing_batch_orders values (${b!.id}, ${o.id}, ${o.net}, ${o.vat}, ${o.total})`;
    await tx`update orders set billing_status = 'in_batch' where id = any(${g.orders.map((o) => o.id)}::uuid[])`;
    await audit(tx, s, "billing.batch_created", "billing_batch", b!.id, { numero: b!.number, commandes: g.orders.length, total_ht: g.net });
  }
  return { count: groups.length };
});
export const setBatchStatus = (s: Session, id: string, to: "validated" | "exported" | "cancelled") => withService(async (tx) => {
  const from = { validated: ["draft"], exported: ["validated", "exported"], cancelled: ["draft", "validated"] }[to];
  const r = await tx`update billing_batches set status = ${to} where id = ${id} and organization_id = ${s.orgId} and status = any(${from}) returning number`;
  if (!r.length) throw new DomainError("Cette opération n'est pas possible à ce stade.", "conflict");
  if (to === "cancelled") { // les commandes redeviennent facturables
    await tx`update orders set billing_status = 'to_bill' where id in (select order_id from billing_batch_orders where batch_id = ${id})`;
    await tx`delete from billing_batch_orders where batch_id = ${id}`;
  }
  await audit(tx, s, `billing.batch_${to}`, "billing_batch", id);
});
export const invoiceSchema = z.object({ batchId: z.uuid(), externalNumber: z.string().trim().min(2, "Numéro de facture attendu.").max(60), issuedAt: z.iso.date("Date attendue.") });
/** Rattache la référence de la facture émise par le logiciel de gestion officiel. La plateforme n'émet aucune facture. */
export const attachInvoice = (s: Session, i: z.output<typeof invoiceSchema>, fileId: string | null) => withService(async (tx) => {
  const r = await tx`update billing_batches set status = 'invoiced' where id = ${i.batchId} and organization_id = ${s.orgId} and status in ('validated','exported') returning 1`;
  if (!r.length) throw new DomainError("Validez le regroupement avant d'y associer une facture.", "conflict");
  await tx`insert into invoice_references (organization_id, batch_id, external_number, issued_at, file_id, created_by) values (${s.orgId}, ${i.batchId}, ${i.externalNumber}, ${i.issuedAt}, ${fileId}, ${s.userId})`;
  await tx`update orders set billing_status = 'invoiced' where id in (select order_id from billing_batch_orders where batch_id = ${i.batchId})`;
  await audit(tx, s, "billing.invoiced", "billing_batch", i.batchId, { facture: i.externalNumber });
});
export type Batch = { id: string; number: string; scope: string; label: string; from: string; to: string; status: string; net: number; vat: number; total: number; orders: number; invoice: string | null; invoiceFile: string | null };
export const listBatches = (s: Session) => withUser(s, (tx) => tx<Batch[]>`select b.id, b.number, b.scope, b.scope_label label, b.period_start::text "from", b.period_end::text "to", b.status, b.net_cents net, b.vat_cents vat, b.total_cents total,
  (select count(*)::int from billing_batch_orders x where x.batch_id = b.id) orders, i.external_number invoice, i.file_id "invoiceFile" from billing_batches b left join invoice_references i on i.batch_id = b.id order by b.created_at desc, b.number desc limit 200`);
/** Lignes comptables d'un regroupement : format pivot, à adapter au logiciel de gestion retenu (Promotool ou autre). */
export const batchLines = (s: Session, id: string) => withUser(s, (tx) => tx<{ batch: string; number: string; placed: string; requester: string; region: string | null; agency: string | null; entity: string | null; costCenter: string | null; billTo: string; ref: string; sku: string; name: string; quantity: number; unit: number; line: number; vatBp: number; shipping: number; internalRef: string | null }[]>`
  select b.number batch, o.number, o.placed_at::date::text placed, o.requester_name requester, r.name region, a.name agency, le.name entity, cc.code "costCenter", o.bill_to->>'name' "billTo", i.product_ref ref, i.sku, i.name || ' — ' || i.variant_label name, i.quantity, i.unit_price_cents unit, i.line_cents line, o.vat_bp "vatBp", o.shipping_cents shipping, o.internal_ref "internalRef"
  from billing_batches b join billing_batch_orders x on x.batch_id = b.id join orders o on o.id = x.order_id join order_items i on i.order_id = o.id and i.status not in ('cancelled','rejected')
  left join regions r on r.id = o.region_id left join agencies a on a.id = o.agency_id left join legal_entities le on le.id = o.legal_entity_id left join cost_centers cc on cc.id = o.cost_center_id where b.id = ${id} order by o.number, i.position`);
