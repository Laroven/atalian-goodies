import "server-only";
import { z } from "zod";
import { DomainError } from "@/domain/errors";
import type { Session } from "../auth/accounts";
import { withService, type Tx } from "../db";
import { audit } from "./audit";
import { notify } from "./notify";

type Who = Pick<Session, "userId" | "orgId" | "name">;
const move = (tx: Tx, w: Who, m: { variantId: string; warehouseId: string; type: string; physical?: number; reserved?: number; reason?: string | null; orderId?: string | null; replenishmentId?: string | null }) =>
  tx`insert into inventory_movements (organization_id, variant_id, warehouse_id, type, delta_physical, delta_reserved, reason, order_id, replenishment_id, actor_id, actor_label)
    values (${w.orgId}, ${m.variantId}, ${m.warehouseId}, ${m.type}, ${m.physical ?? 0}, ${m.reserved ?? 0}, ${m.reason ?? null}, ${m.orderId ?? null}, ${m.replenishmentId ?? null}, ${w.userId}, ${w.name})`;

async function alertIfLow(tx: Tx, orgId: string, variantIds: string[]) {
  const low = await tx<{ id: string; name: string; label: string; available: number }[]>`select v.id, p.name, v.label, sum(i.physical - i.reserved)::int available from inventory i join product_variants v on v.id = i.variant_id join products p on p.id = v.product_id
    where v.id = any(${variantIds}::uuid[]) group by v.id, p.name, v.label having sum(i.physical - i.reserved) <= sum(i.alert_threshold)`;
  for (const l of low) await notify(tx, { orgId, event: "stock.alert", key: `${l.id}:${new Date().toISOString().slice(0, 10)}`, title: `Stock bas : ${l.name} (${l.label})`, body: `Disponible : ${l.available}.`, link: "/admin/stocks?etat=alerte" });
}

/**
 * Réserve tout ou rien. Les lignes d'inventaire sont verrouillées dans un ordre stable (variante, entrepôt) :
 * deux commandes simultanées se suivent au lieu de survendre ou de s'interbloquer.
 */
export async function reserve(tx: Tx, w: Who, order: { id: string; number: string }, demands: { itemId: string; variantId: string; quantity: number; name: string }[]) {
  if (!demands.length) return;
  const ids = [...new Set(demands.map((d) => d.variantId))];
  const inv = await tx<{ variant_id: string; warehouse_id: string; free: number }[]>`select i.variant_id, i.warehouse_id, i.physical - i.reserved free from inventory i join warehouses w on w.id = i.warehouse_id
    where i.variant_id = any(${ids}::uuid[]) and w.organization_id = ${w.orgId} and w.is_active order by i.variant_id, i.warehouse_id for update of i`;
  for (const d of demands) {
    let left = d.quantity;
    for (const row of inv.filter((r) => r.variant_id === d.variantId)) {
      const take = Math.min(left, row.free);
      if (take <= 0) continue;
      row.free -= take; left -= take;
      await tx`update inventory set reserved = reserved + ${take} where variant_id = ${d.variantId} and warehouse_id = ${row.warehouse_id}`;
      await tx`insert into stock_reservations (order_item_id, variant_id, warehouse_id, quantity) values (${d.itemId}, ${d.variantId}, ${row.warehouse_id}, ${take})`;
      await move(tx, w, { variantId: d.variantId, warehouseId: row.warehouse_id, type: "reserve", reserved: take, reason: `Commande ${order.number}`, orderId: order.id });
    }
    if (left > 0) throw new DomainError(`Stock insuffisant pour « ${d.name} ». Ajustez la quantité puis réessayez.`, "conflict");
  }
  await alertIfLow(tx, w.orgId, ids);
}

export async function releaseItem(tx: Tx, w: Who, order: { id: string; number: string }, itemId: string) {
  const rs = await tx<{ id: string; variant_id: string; warehouse_id: string; quantity: number }[]>`select id, variant_id, warehouse_id, quantity from stock_reservations where order_item_id = ${itemId} and status = 'active' order by variant_id, warehouse_id for update`;
  for (const r of rs) {
    await tx`update inventory set reserved = reserved - ${r.quantity} where variant_id = ${r.variant_id} and warehouse_id = ${r.warehouse_id}`;
    await tx`update stock_reservations set status = 'released' where id = ${r.id}`;
    await move(tx, w, { variantId: r.variant_id, warehouseId: r.warehouse_id, type: "release", reserved: -r.quantity, reason: `Annulation ${order.number}`, orderId: order.id });
  }
}
/** Sortie de stock à l'expédition : consomme les réservations de la ligne, composant par composant pour un kit. */
export async function consumeItem(tx: Tx, w: Who, order: { id: string; number: string }, itemId: string, needs: { variantId: string; quantity: number }[]) {
  for (const n of needs.toSorted((a, b) => a.variantId.localeCompare(b.variantId))) {
    let left = n.quantity;
    const rs = await tx<{ id: string; warehouse_id: string; quantity: number }[]>`select id, warehouse_id, quantity from stock_reservations where order_item_id = ${itemId} and variant_id = ${n.variantId} and status = 'active' order by warehouse_id for update`;
    for (const r of rs) {
      const take = Math.min(left, r.quantity);
      if (!take) continue;
      left -= take;
      await tx`update inventory set physical = physical - ${take}, reserved = reserved - ${take} where variant_id = ${n.variantId} and warehouse_id = ${r.warehouse_id}`;
      await tx`update stock_reservations set quantity = quantity - ${take}, status = case when quantity = ${take} then 'consumed' else status end where id = ${r.id}`;
      await move(tx, w, { variantId: n.variantId, warehouseId: r.warehouse_id, type: "issue", physical: -take, reserved: -take, reason: `Expédition ${order.number}`, orderId: order.id });
    }
    if (left) throw new DomainError("La quantité expédiée dépasse le stock réservé pour cette ligne.", "conflict");
  }
}

export const movementSchema = z.object({
  variantId: z.uuid(), warehouseId: z.uuid(), type: z.enum(["receipt", "issue", "adjustment", "count", "return"]),
  quantity: z.coerce.number().int("Nombre entier attendu."), reason: z.string().trim().min(3, "Précisez le motif.").max(200),
});
export const recordMovement = (s: Session, i: z.output<typeof movementSchema>) => withService(async (tx) => {
  const ok = await tx`select 1 from product_variants v join products p on p.id = v.product_id, warehouses w where v.id = ${i.variantId} and w.id = ${i.warehouseId} and p.organization_id = ${s.orgId} and w.organization_id = ${s.orgId} and not p.is_kit`;
  if (!ok.length) throw new DomainError("Référence ou entrepôt introuvable.", "not_found");
  await tx`insert into inventory (variant_id, warehouse_id) values (${i.variantId}, ${i.warehouseId}) on conflict do nothing`;
  const [inv] = await tx<{ physical: number; reserved: number }[]>`select physical, reserved from inventory where variant_id = ${i.variantId} and warehouse_id = ${i.warehouseId} for update`;
  if (i.type !== "adjustment" && i.quantity < 0) throw new DomainError("Quantité positive attendue.");
  const delta = i.type === "count" ? i.quantity - inv!.physical : i.type === "issue" ? -i.quantity : i.quantity;
  if (inv!.physical + delta < inv!.reserved) throw new DomainError(i.type === "count"
    ? `Inventaire impossible : ${inv!.reserved} unités sont réservées pour des commandes en cours, le stock ne peut pas être inférieur.`
    : `Stock insuffisant : ${inv!.physical} en stock, ${inv!.reserved} réservé${inv!.reserved > 1 ? "s" : ""}, sortie maximale ${inv!.physical - inv!.reserved}.`, "conflict");
  await tx`update inventory set physical = physical + ${delta} where variant_id = ${i.variantId} and warehouse_id = ${i.warehouseId}`;
  await move(tx, s, { variantId: i.variantId, warehouseId: i.warehouseId, type: i.type, physical: delta, reason: i.reason });
  await audit(tx, s, "stock.movement", "product_variant", i.variantId, { type: i.type, delta, motif: i.reason });
  if (delta < 0) await alertIfLow(tx, s.orgId, [i.variantId]);
});
export const setThreshold = (s: Session, i: { variantId: string; warehouseId: string; threshold: number }) => withService(async (tx) => {
  const r = await tx`update inventory i set alert_threshold = ${i.threshold} from warehouses w where w.id = i.warehouse_id and w.organization_id = ${s.orgId} and i.variant_id = ${i.variantId} and i.warehouse_id = ${i.warehouseId} returning 1`;
  if (!r.length) throw new DomainError("Ligne de stock introuvable.", "not_found");
  await audit(tx, s, "stock.threshold", "product_variant", i.variantId, { seuil: i.threshold });
});

/* — Réapprovisionnements — */
export const replenishmentSchema = z.object({
  supplierId: z.uuid("Choisissez un fournisseur."), warehouseId: z.uuid("Choisissez un entrepôt."), expectedAt: z.iso.date().nullable(), notes: z.string().trim().max(500),
  items: z.array(z.object({ variantId: z.uuid("Choisissez une référence."), quantity: z.coerce.number().int().min(1, "Quantité invalide.") })).min(1, "Ajoutez au moins une référence."),
});
export const createReplenishment = (s: Session, i: z.output<typeof replenishmentSchema>) => withService(async (tx) => {
  const ok = await tx`select 1 from suppliers f, warehouses w where f.id = ${i.supplierId} and w.id = ${i.warehouseId} and f.organization_id = ${s.orgId} and w.organization_id = ${s.orgId}`;
  const [c] = await tx<{ n: number }[]>`select count(*)::int n from product_variants v join products p on p.id = v.product_id where v.id = any(${i.items.map((x) => x.variantId)}::uuid[]) and p.organization_id = ${s.orgId} and not p.is_kit`;
  if (!ok.length || c!.n !== new Set(i.items.map((x) => x.variantId)).size) throw new DomainError("Référence, fournisseur ou entrepôt invalide.");
  const [r] = await tx<{ id: string; number: string }[]>`insert into replenishments (organization_id, number, supplier_id, warehouse_id, status, expected_at, notes, created_by) values (${s.orgId}, app.next_number(${s.orgId}, 'APP'), ${i.supplierId}, ${i.warehouseId}, 'ordered', ${i.expectedAt}, ${i.notes}, ${s.userId}) returning id, number`;
  for (const x of i.items) await tx`insert into replenishment_items (replenishment_id, variant_id, quantity_ordered) values (${r!.id}, ${x.variantId}, ${x.quantity})`;
  await audit(tx, s, "replenishment.created", "replenishment", r!.id, { numero: r!.number });
  return r!;
});
export const receiveReplenishment = (s: Session, id: string, receipts: { itemId: string; quantity: number }[]) => withService(async (tx) => {
  const [r] = await tx<{ number: string; warehouse_id: string; status: string }[]>`select number, warehouse_id, status from replenishments where id = ${id} and organization_id = ${s.orgId} for update`;
  if (!r || !["ordered", "partially_received"].includes(r.status)) throw new DomainError("Ce réapprovisionnement ne peut plus être réceptionné.");
  if (!receipts.some((x) => x.quantity > 0)) throw new DomainError("Indiquez au moins une quantité reçue.");
  for (const x of receipts.filter((q) => q.quantity > 0)) {
    const [it] = await tx<{ variant_id: string }[]>`update replenishment_items set quantity_received = quantity_received + ${x.quantity} where id = ${x.itemId} and replenishment_id = ${id} and quantity_received + ${x.quantity} <= quantity_ordered returning variant_id`;
    if (!it) throw new DomainError("La quantité reçue dépasse la quantité commandée.");
    await tx`insert into inventory (variant_id, warehouse_id, physical) values (${it.variant_id}, ${r.warehouse_id}, ${x.quantity}) on conflict (variant_id, warehouse_id) do update set physical = inventory.physical + excluded.physical`;
    await move(tx, s, { variantId: it.variant_id, warehouseId: r.warehouse_id, type: "receipt", physical: x.quantity, reason: `Réception ${r.number}`, replenishmentId: id });
  }
  await tx`update replenishments set status = case when exists (select 1 from replenishment_items where replenishment_id = ${id} and quantity_received < quantity_ordered) then 'partially_received' else 'received' end where id = ${id}`;
  await audit(tx, s, "replenishment.received", "replenishment", id, { numero: r.number });
});
export const cancelReplenishment = (s: Session, id: string) => withService(async (tx) => {
  const r = await tx`update replenishments set status = 'cancelled' where id = ${id} and organization_id = ${s.orgId} and status in ('draft','ordered') returning number`;
  if (!r.length) throw new DomainError("Annulation impossible : des quantités ont déjà été reçues.");
  await audit(tx, s, "replenishment.cancelled", "replenishment", id);
});
