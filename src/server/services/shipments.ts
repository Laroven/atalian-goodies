import "server-only";
import { z } from "zod";
import { DomainError } from "@/domain/errors";
import { STOCKED } from "@/domain/labels";
import { blockedByApproval, isShippable, type ItemStatus } from "@/domain/order-state";
import type { Session } from "../auth/accounts";
import { withService, withUser } from "../db";
import { audit } from "./audit";
import { notify } from "./notify";
import { addHistory, inQueue, refreshOrder } from "./orders";
import { consumeItem } from "./stock";

export const shipSchema = z.object({
  orderNumber: z.string().min(3),
  carrier: z.string().trim().min(2, "Indiquez le transporteur.").max(80),
  trackingNumber: z.string().trim().max(80),
  trackingUrl: z.union([z.literal(""), z.url({ protocol: /^https$/, message: "Lien de suivi en https attendu." })]),
  items: z.array(z.object({ id: z.uuid(), quantity: z.coerce.number().int().min(0) })),
});
export const createShipment = (s: Session, i: z.output<typeof shipSchema>) => withService(async (tx) => {
  const [o] = await tx<{ id: string; number: string; user_id: string; mixed_policy: "split" | "block" }[]>`select id, number, user_id, mixed_policy from orders where number = ${i.orderNumber} and organization_id = ${s.orgId} for update`;
  if (!o) throw new DomainError("Commande introuvable.", "not_found");
  const items = await tx<{ id: string; name: string; status: ItemStatus; quantity: number; quantity_shipped: number; supply_mode: string; variant_id: string; components: { variantId: string; quantity: number }[] }[]>`select id, name, status, quantity, quantity_shipped, supply_mode, variant_id, components from order_items where order_id = ${o.id} order by id for update`;
  if (blockedByApproval(o.mixed_policy, items.map((x) => x.status))) throw new DomainError("Commande bloquée tant qu'une validation communication est en attente.", "conflict");
  const picked = i.items.filter((x) => x.quantity > 0);
  if (!picked.length) throw new DomainError("Indiquez au moins une quantité à expédier.");
  const [sh] = await tx<{ id: string; number: string }[]>`insert into shipments (organization_id, order_id, number, carrier, tracking_number, tracking_url, created_by) values (${s.orgId}, ${o.id}, app.next_number(${s.orgId}, 'EXP'), ${i.carrier}, ${i.trackingNumber || null}, ${i.trackingUrl || null}, ${s.userId}) returning id, number`;
  for (const p of picked) {
    const it = items.find((x) => x.id === p.id);
    if (!it || !isShippable(it.status)) throw new DomainError(`${it?.name ?? "Cette ligne"} n'est pas prête à expédier.`, "conflict");
    const left = it.quantity - it.quantity_shipped;
    if (p.quantity > left) throw new DomainError(`${it.name} : il reste ${left} unités à expédier.`);
    if (STOCKED.includes(it.supply_mode)) await consumeItem(tx, s, o, it.id, it.components.length ? it.components.map((c) => ({ variantId: c.variantId, quantity: c.quantity * p.quantity })) : [{ variantId: it.variant_id, quantity: p.quantity }]);
    await tx`insert into shipment_items values (${sh!.id}, ${it.id}, ${p.quantity})`;
    const to: ItemStatus = p.quantity === left ? "shipped" : "partially_shipped";
    await tx`update order_items set quantity_shipped = quantity_shipped + ${p.quantity}, status = ${to} where id = ${it.id}`;
    await addHistory(tx, s, { orderId: o.id, itemId: it.id, from: it.status, to, comment: `${p.quantity} unités — ${sh!.number}` });
  }
  await audit(tx, s, "shipment.created", "shipment", sh!.id, { commande: o.number, expedition: sh!.number });
  const status = await refreshOrder(tx, s, o.id);
  await notify(tx, { orgId: s.orgId, event: "order.shipped", key: sh!.id, title: `Commande ${o.number} expédiée${status === "shipped" ? "" : " partiellement"}`, body: `${i.carrier}${i.trackingNumber ? ` — suivi ${i.trackingNumber}` : ""}.`, link: `/commandes/${o.number}`, userIds: [o.user_id], exceptUserId: s.userId });
  return { number: sh!.number };
});
export const markDelivered = (s: Session, shipmentId: string) => withService(async (tx) => {
  const [sh] = await tx<{ order_id: string; number: string }[]>`select s.order_id, s.number from shipments s join orders o on o.id = s.order_id where s.id = ${shipmentId} and s.organization_id = ${s.orgId} and s.status = 'shipped' for update`;
  if (!sh) throw new DomainError("Expédition introuvable ou déjà livrée.", "not_found");
  await tx`update shipments set status = 'delivered', delivered_at = now() where id = ${shipmentId}`;
  const done = await tx<{ id: string }[]>`update order_items i set status = 'delivered' where i.order_id = ${sh.order_id} and i.status = 'shipped'
    and not exists (select 1 from shipment_items si join shipments x on x.id = si.shipment_id where si.order_item_id = i.id and x.status <> 'delivered') returning id`;
  for (const d of done) await addHistory(tx, s, { orderId: sh.order_id, itemId: d.id, from: "shipped", to: "delivered", comment: sh.number });
  await audit(tx, s, "shipment.delivered", "shipment", shipmentId, { expedition: sh.number });
  await refreshOrder(tx, s, sh.order_id);
});
export const listShipments = (s: Session, status?: string) => withUser(s, (tx) => tx<{ id: string; number: string; order: string; requester: string; city: string; agency: string | null; carrier: string | null; tracking: string | null; url: string | null; status: string; shippedAt: Date; deliveredAt: Date | null; units: number }[]>`
  select s.id, s.number, o.number "order", o.requester_name requester, o.ship_to->>'city' city, a.name agency, s.carrier, s.tracking_number tracking, s.tracking_url url, s.status, s.shipped_at "shippedAt", s.delivered_at "deliveredAt", (select sum(quantity)::int from shipment_items si where si.shipment_id = s.id) units
  from shipments s join orders o on o.id = s.order_id left join agencies a on a.id = o.agency_id where true ${status ? tx`and s.status = ${status}` : tx``} order by s.shipped_at desc limit 200`);
export const readyOrders = (s: Session) => withUser(s, (tx) => tx<{ number: string; requester: string; agency: string | null; units: number }[]>`
  select o.number, o.requester_name requester, a.name agency, sum(i.quantity - i.quantity_shipped)::int units from orders o join order_items i on i.order_id = o.id and i.status in ('ready','partially_shipped') left join agencies a on a.id = o.agency_id where ${inQueue(tx, "a-expedier")} group by o.number, o.requester_name, a.name, o.placed_at order by o.placed_at`);
