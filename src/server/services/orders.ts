import "server-only";
import { z } from "zod";
import { DomainError } from "@/domain/errors";
import { STOCKED } from "@/domain/labels";
import { blockedByApproval, BULK_STEPS, canTransition, deriveOrderStatus, isCancellableByUser, isClosed, previousStatus, STATUS, type ItemStatus } from "@/domain/order-state";
import { amountDue, orderTotals, shippingFee } from "@/domain/pricing";
import { sha256 } from "../auth/crypto";
import type { Session } from "../auth/accounts";
import { withService, withUser, type Tx } from "../db";
import { audit } from "./audit";
import { readCart } from "./cart";
import { notify } from "./notify";
import { getSetting } from "./settings";
import { releaseItem, reserve } from "./stock";

export const checkoutSchema = z.object({
  idempotencyKey: z.uuid(),
  agencyId: z.uuid("Choisissez une agence."),
  costCenterId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  addressId: z.uuid("Choisissez une adresse de livraison."),
  shippingMethodId: z.uuid("Choisissez un mode de livraison."),
  recipient: z.string().trim().min(2, "Indiquez le destinataire.").max(120),
  internalRef: z.string().trim().max(60),
  comment: z.string().trim().max(1000),
  expectedTotalCents: z.number().int(),
});

export const addHistory = (tx: Tx, w: { userId: string | null; name: string }, h: { orderId: string; itemId: string | null; from: string | null; to: string; comment?: string | null }) =>
  tx`insert into order_status_history (order_id, order_item_id, from_status, to_status, actor_id, actor_label, comment) values (${h.orderId}, ${h.itemId}, ${h.from}, ${h.to}, ${w.userId}, ${w.name}, ${h.comment || null})`;

type ItemRow = { status: ItemStatus; supply_mode: string; requires_approval: boolean; variant_id: string; quantity: number; name: string; components: { variantId: string; quantity: number; name: string }[] };
export const stockDemands = (id: string, i: Omit<ItemRow, "status" | "requires_approval">) =>
  !STOCKED.includes(i.supply_mode) ? [] : i.components.length
    ? i.components.map((c) => ({ itemId: id, variantId: c.variantId, quantity: c.quantity * i.quantity, name: `${i.name} — ${c.name}` }))
    : [{ itemId: id, variantId: i.variant_id, quantity: i.quantity, name: i.name }];

/** Avec un visuel, la communication est saisie ; sans visuel, c'est d'abord au graphisme d'en composer un. */
export const notifyArtwork = (tx: Tx, s: Session, a: { requestId: string; version: number; hasFile: boolean; number: string; product: string }) =>
  notify(tx, { orgId: s.orgId, event: a.hasFile ? "approval.required" : "artwork.needed", key: `${a.requestId}:${a.version}`, title: `${a.hasFile ? (a.version > 1 ? "Nouvelle version à valider" : "Validation requise") : "Visuel à composer"} — ${a.number}`, body: `${a.product}, version ${a.version}, par ${s.name}.`, link: `/admin/validations/${a.requestId}`, exceptUserId: a.version > 1 ? s.userId : null });
/** Une ligne annulée n'attend plus de décision. */
const closeApproval = async (tx: Tx, s: Session, itemId: string, reason: string) => {
  const [r] = await tx<{ id: string; v: string }[]>`update approval_requests set status = 'cancelled' where order_item_id = ${itemId} and status <> 'rejected' returning id, current_version_id v`;
  if (r) await tx`insert into approval_history (approval_request_id, action, actor_id, actor_label, comment, artwork_version_id) values (${r.id}, 'cancelled', ${s.userId}, ${s.name}, ${reason}, ${r.v})`;
};

/** Recalcule le statut de la commande à partir de ses lignes et prévient le demandeur si ce statut change. */
export async function refreshOrder(tx: Tx, w: { userId: string }, orderId: string) {
  const [o] = await tx<{ status: ItemStatus; number: string; user_id: string; organization_id: string; region_id: string | null }[]>`select status, number, user_id, organization_id, region_id from orders where id = ${orderId} for update`;
  const items = await tx<{ status: ItemStatus }[]>`select status from order_items where order_id = ${orderId}`;
  const next = deriveOrderStatus(items.map((i) => i.status));
  if (next === o!.status) return next;
  const closed = next === "cancelled" || next === "rejected";
  await tx`update orders set status = ${next}, billing_status = case when ${closed} and billing_status = 'to_bill' then 'not_billable' else billing_status end where id = ${orderId}`;
  // « Reçue » et « Validée » ne sont pas des nouvelles : la première suit l'envoi, la seconde a déjà son message d'accord.
  if (!["received", "validated", "pending_approval", "changes_requested", "rejected", "partially_shipped", "shipped"].includes(next)) // ces étapes ont leur propre notification
    await notify(tx, { orgId: o!.organization_id, event: "order.status", key: `${orderId}:${next}`, title: `Commande ${o!.number} — ${STATUS[next].label}`, body: "Le suivi de votre commande a été mis à jour.", link: `/commandes/${o!.number}`, userIds: [o!.user_id], exceptUserId: w.userId });
  return next;
}

/**
 * Transforme le panier en commande, en une seule transaction : contrôle des prix et quantités, réservation des stocks,
 * figeage des montants. La même clé d'idempotence renvoie toujours la même commande.
 */
export const placeOrder = (s: Session, i: z.output<typeof checkoutSchema>) => withService(async (tx) => {
  await tx`select pg_advisory_xact_lock(hashtext(${"order:" + s.userId}))`;
  const [dup] = await tx<{ number: string }[]>`select number from orders where user_id = ${s.userId} and idempotency_key = ${i.idempotencyKey}`;
  if (dup) return { number: dup.number, duplicate: true };

  const lines = await readCart(tx, s.userId, s.orgId);
  if (!lines.length) throw new DomainError("Votre panier est vide.");
  const bad = lines.find((l) => l.error);
  if (bad) throw new DomainError(`${bad.name} : ${bad.error}`);

  const [ag] = await tx<{ id: string; region_id: string; region: string; legal_entity_id: string | null; name: string }[]>`select a.id, a.region_id, r.name region, a.legal_entity_id, a.name from agencies a join regions r on r.id = a.region_id where a.id = ${i.agencyId} and a.organization_id = ${s.orgId} and a.is_active`;
  const [addr] = await tx<{ label: string; line1: string; line2: string | null; postalCode: string; city: string; country: string }[]>`select label, line1, line2, postal_code "postalCode", city, country from addresses where id = ${i.addressId} and organization_id = ${s.orgId} and is_authorized`;
  const [method] = await tx<{ name: string; feeCents: number; freeFromCents: number | null; leadMin: number; leadMax: number }[]>`select name, fee_cents "feeCents", free_from_cents "freeFromCents", lead_min_days "leadMin", lead_max_days "leadMax" from shipping_methods where id = ${i.shippingMethodId} and organization_id = ${s.orgId} and is_active`;
  if (!ag || !addr || !method) throw new DomainError("Agence, adresse ou mode de livraison invalide.");
  if ((await ownRegionOnly(tx, s)) && ag.region_id !== s.regionId) throw new DomainError("Vous ne pouvez commander que pour une agence de votre région.", "forbidden");
  if (i.costCenterId && !(await tx`select 1 from cost_centers where id = ${i.costCenterId} and organization_id = ${s.orgId} and is_active and (agency_id is null or agency_id = ${ag.id})`).length) throw new DomainError("Ce centre de coût n'est pas rattaché à l'agence choisie.");
  const [bill] = await tx<{ id: string; name: string; line1: string; postalCode: string; city: string; vatNumber: string | null; legal_entity_id: string | null }[]>`
    select id, name, line1, postal_code "postalCode", city, vat_number "vatNumber", legal_entity_id from billing_entities where organization_id = ${s.orgId} and is_active
      and (agency_id = ${ag.id} or (agency_id is null and region_id = ${ag.region_id}) or is_default) order by (agency_id = ${ag.id}) desc nulls last, (region_id = ${ag.region_id}) desc nulls last limit 1`;
  if (!bill) throw new DomainError("Aucune entité de facturation n'est configurée. Contactez un administrateur.");

  const cfg = await getSetting(tx, s.orgId, "orders");
  const subtotal = lines.reduce((a, l) => a + l.lineCents, 0), t = orderTotals(lines.map((l) => ({ unitCents: l.unitCents, quantity: l.quantity })), shippingFee(method, subtotal), cfg.vatBp);
  if (t.total !== i.expectedTotalCents) throw new DomainError("Les tarifs ont été mis à jour depuis l'affichage. Vérifiez le nouveau total avant de confirmer.", "conflict");

  const initial = (l: (typeof lines)[number]): ItemStatus => (l.approval ? "pending_approval" : "received");
  const [o] = await tx<{ id: string; number: string }[]>`insert into orders (organization_id, number, user_id, requester_name, region_id, agency_id, cost_center_id, legal_entity_id, billing_entity_id, status, mixed_policy, has_approval, ship_to, bill_to, shipping_method, internal_ref, comment,
      subtotal_cents, discount_cents, shipping_cents, vat_bp, vat_cents, total_cents, idempotency_key)
    values (${s.orgId}, app.next_number(${s.orgId}, 'CMD'), ${s.userId}, ${s.name}, ${ag.region_id}, ${ag.id}, ${i.costCenterId}, ${ag.legal_entity_id}, ${bill.id}, ${deriveOrderStatus(lines.map(initial))}, ${cfg.mixedPolicy}, ${lines.some((l) => l.approval)},
      ${tx.json({ ...addr, recipient: i.recipient })}, ${tx.json({ name: bill.name, line1: bill.line1, postalCode: bill.postalCode, city: bill.city, vatNumber: bill.vatNumber })}, ${tx.json(method)}, ${i.internalRef || null}, ${i.comment || null},
      ${t.subtotal}, ${t.discount}, ${t.shipping}, ${cfg.vatBp}, ${t.vat}, ${t.total}, ${i.idempotencyKey}) returning id, number`;
  const demands = [];
  for (const [pos, l] of lines.entries()) {
    const st = initial(l);
    const [it] = await tx<{ id: string }[]>`insert into order_items (order_id, product_id, variant_id, product_ref, sku, name, variant_label, image_path, unit_price_cents, quantity, line_cents, supply_mode, requires_approval, components, lead_min_days, lead_max_days, status, position)
      values (${o!.id}, ${l.productId}, ${l.variantId}, ${l.ref}, ${l.sku}, ${l.name}, ${l.variantLabel}, ${l.image}, ${l.unitCents}, ${l.quantity}, ${l.lineCents}, ${l.supplyMode}, ${l.approval}, ${tx.json(l.components)}, ${l.leadMin}, ${l.leadMax}, ${st}, ${pos}) returning id`;
    await addHistory(tx, s, { orderId: o!.id, itemId: it!.id, from: null, to: st });
    if (l.approval) {
      const v = await addVersion(tx, s, it!.id, l.customization!, l.artworkFileId);
      const [r] = await tx<{ id: string }[]>`insert into approval_requests (organization_id, order_item_id, current_version_id) values (${s.orgId}, ${it!.id}, ${v}) returning id`;
      await tx`insert into approval_history (approval_request_id, action, actor_id, actor_label, artwork_version_id) values (${r!.id}, 'submitted', ${s.userId}, ${s.name}, ${v})`;
      await notifyArtwork(tx, s, { requestId: r!.id, version: 1, hasFile: !!l.artworkFileId, number: o!.number, product: `${l.name} (${l.quantity})` });
    }
    if (!l.approval || cfg.reserveOn === "order") demands.push(...stockDemands(it!.id, { supply_mode: l.supplyMode, variant_id: l.variantId, quantity: l.quantity, name: l.name, components: l.components }));
  }
  await reserve(tx, s, o!, demands);
  await tx`delete from cart_items where cart_id in (select id from carts where user_id = ${s.userId} and organization_id = ${s.orgId})`;
  await audit(tx, s, "order.created", "order", o!.id, { numero: o!.number, total_ht: t.net });
  await notify(tx, { orgId: s.orgId, event: "order.created", key: o!.id, title: `Nouvelle commande ${o!.number}`, body: `${s.name} — ${ag.name} (${ag.region}).`, link: `/admin/commandes/${o!.number}`, regionId: ag.region_id, exceptUserId: s.userId });
  return { number: o!.number, duplicate: false };
});

export async function addVersion(tx: Tx, s: Session, itemId: string, customization: unknown, fileId: string | null) {
  const [f] = fileId ? await tx<{ sha256: string }[]>`select sha256 from files where id = ${fileId} and organization_id = ${s.orgId} and kind = 'artwork' and scan_status <> 'quarantined'` : [];
  if (fileId && !f) throw new DomainError("Fichier introuvable.");
  // Empreinte du contenu exact soumis : informations saisies + fichier.
  const digest = sha256(JSON.stringify(customization) + (f?.sha256 ?? ""));
  const [v] = await tx<{ id: string }[]>`insert into artwork_versions (order_item_id, version_no, file_id, sha256, customization, created_by)
    values (${itemId}, (select coalesce(max(version_no), 0) + 1 from artwork_versions where order_item_id = ${itemId}), ${fileId}, ${digest}, ${tx.json(customization as never)}, ${s.userId}) returning id`;
  return v!.id;
}

const lockItem = async (tx: Tx, orgId: string, itemId: string) => {
  const [i] = await tx<(ItemRow & { order_id: string; number: string; user_id: string; mixed_policy: "split" | "block"; quantity_shipped: number })[]>`
    select i.status, i.supply_mode, i.requires_approval, i.variant_id, i.quantity, i.name, i.components, i.quantity_shipped, i.order_id, o.number, o.user_id, o.mixed_policy
    from order_items i join orders o on o.id = i.order_id where i.id = ${itemId} and o.organization_id = ${orgId} for update of o, i`;
  if (!i) throw new DomainError("Ligne de commande introuvable.", "not_found");
  return i;
};
/** Avance (ou corrige) une ligne, sans recalculer la commande : c'est à l'appelant de le faire une fois toutes les lignes traitées. */
async function moveItem(tx: Tx, s: Session, itemId: string, to: ItemStatus, comment: string) {
  const i = await lockItem(tx, s.orgId, itemId);
  const back = previousStatus(i.status, i.requires_approval) === to;
  if (!back && !canTransition(i.status, to)) throw new DomainError(`Passage de « ${STATUS[i.status].label} » à « ${STATUS[to].label} » impossible.`, "conflict");
  if (to === "cancelled" && !comment) throw new DomainError("Indiquez le motif d'annulation.");
  if (back && comment.length < 3) throw new DomainError("Indiquez pourquoi la ligne revient à l'étape précédente.");
  const siblings = await tx<{ status: ItemStatus }[]>`select status from order_items where order_id = ${i.order_id}`;
  if (to !== "cancelled" && blockedByApproval(i.mixed_policy, siblings.map((x) => x.status))) throw new DomainError("Commande bloquée tant qu'une validation communication est en attente (règle de panier mixte).", "conflict");
  if (to === "cancelled") { await releaseItem(tx, s, { id: i.order_id, number: i.number }, itemId); await closeApproval(tx, s, itemId, comment); }
  await tx`update order_items set status = ${to} where id = ${itemId}`;
  await addHistory(tx, s, { orderId: i.order_id, itemId, from: i.status, to, comment });
  await audit(tx, s, "order.item_status", "order_item", itemId, { commande: i.number, de: i.status, vers: to, ...(back ? { retour: true } : {}) });
  return i.order_id;
}
/** Avancement manuel d'une ligne par Fanystyle. */
export const setItemStatus = (s: Session, itemId: string, to: ItemStatus, comment: string) => withService(async (tx) => refreshOrder(tx, s, await moveItem(tx, s, itemId, to, comment)));
/** Même étape pour toutes les lignes qui peuvent la franchir : tout passe, ou rien. */
export const advanceOrder = (s: Session, number: string, to: ItemStatus) => withService(async (tx) => {
  const step = BULK_STEPS.find((x) => x.to === to);
  if (!step) throw new DomainError("Étape invalide.");
  const rows = await tx<{ id: string; order_id: string }[]>`select i.id, i.order_id from order_items i join orders o on o.id = i.order_id where o.number = ${number} and o.organization_id = ${s.orgId} and i.status = any(${step.from}::text[]) order by i.position`;
  if (!rows.length) throw new DomainError("Aucun article ne peut passer à cette étape. Actualisez la page.", "conflict");
  for (const r of rows) await moveItem(tx, s, r.id, to, "");
  await refreshOrder(tx, s, rows[0]!.order_id);
  return { moved: rows.length };
});
/** Annulation par le demandeur, tant qu'aucune ligne n'est engagée. */
export const cancelOwnOrder = (s: Session, number: string, reason: string) => withService(async (tx) => {
  const [o] = await tx<{ id: string; number: string }[]>`select id, number from orders where number = ${number} and user_id = ${s.userId} and organization_id = ${s.orgId} for update`;
  if (!o) throw new DomainError("Commande introuvable.", "not_found");
  const items = await tx<{ id: string; status: ItemStatus }[]>`select id, status from order_items where order_id = ${o.id} and status not in ('cancelled','rejected') for update`;
  if (!items.length || !items.every((i) => isCancellableByUser(i.status))) throw new DomainError("Cette commande est déjà en traitement. Contactez le support pour toute modification.", "conflict");
  for (const i of items) {
    await releaseItem(tx, s, o, i.id);
    await closeApproval(tx, s, i.id, reason);
    await tx`update order_items set status = 'cancelled' where id = ${i.id}`;
    await addHistory(tx, s, { orderId: o.id, itemId: i.id, from: i.status, to: "cancelled", comment: reason });
  }
  await audit(tx, s, "order.cancelled", "order", o.id, { numero: number });
  await refreshOrder(tx, s, o.id);
});

/* — Lecture (RLS : chacun ne voit que son périmètre) — */
/** Moment à partir duquel une commande devient facturable (réglage du back-office). */
export const isBillable = (tx: Tx, from: string) => tx`(o.billing_status = 'to_bill' ${from === "placed" ? tx`and o.status not in ('cancelled','rejected','pending_approval','changes_requested')` : from === "shipped" ? tx`and o.status in ('shipped','delivered')` : tx`and o.status = 'delivered'`})`;
/** À l'affichage, « À facturer » n'apparaît que lorsque la facturation est réellement possible. */
const billableFrom = async (tx: Tx, s: Session) => (await getSetting(tx, s.orgId, "billing")).billableFrom;
const billingLabel = (tx: Tx, from: string) => tx`case when o.billing_status = 'to_bill' and not ${isBillable(tx, from)} then 'not_yet' else o.billing_status end`;
/**
 * Files de travail : elles se lisent sur les lignes, pas sur le statut global. Une commande mixte peut attendre
 * une validation et contenir en même temps des articles à préparer ou à expédier.
 */
export const QUEUES = { "a-prendre-en-charge": "À prendre en charge", "a-expedier": "À expédier" } as const;
export type Queue = keyof typeof QUEUES;
export const inQueue = (tx: Tx, q: Queue) => tx`(exists (select 1 from order_items w where w.order_id = o.id and w.status in ${q === "a-expedier" ? tx`('ready','partially_shipped')` : tx`('received','validated')`})
  and not (o.mixed_policy = 'block' and exists (select 1 from order_items w where w.order_id = o.id and w.status in ('pending_approval','changes_requested'))))`;
export type OrderRow = { id: string; number: string; status: ItemStatus; placedAt: Date; requester: string; region: string | null; agency: string | null; netCents: number; totalCents: number; placedCents: number; refused: number; items: number; units: number; billingStatus: string; firstImage: string | null; summary: string };
export type OrderFilters = { q?: string; status?: string; regionId?: string; agencyId?: string; from?: string; to?: string; mine?: boolean; page?: number; limit?: number };
export const listOrders = (s: Session, f: OrderFilters) => withUser(s, async (tx) => {
  const limit = f.limit ?? 20, page = Math.max(1, f.page ?? 1), from = await billableFrom(tx, s);
  const rows = await tx<(OrderRow & { total: number; active: number | null; discount: number; shipping: number; vatBp: number })[]>`
    select o.id, o.number, o.status, o.placed_at "placedAt", o.requester_name requester, r.name region, a.name agency, (o.subtotal_cents - o.discount_cents + o.shipping_cents) "placedCents", o.discount_cents discount, o.shipping_cents shipping, o.vat_bp "vatBp", ${billingLabel(tx, from)} "billingStatus",
      x.active, x.refused, x.items, x.units, x."firstImage", x.summary, count(*) over()::int total
    from orders o left join regions r on r.id = o.region_id left join agencies a on a.id = o.agency_id
    cross join lateral (select sum(line_cents) filter (where status not in ('cancelled','rejected'))::int active, count(*) filter (where status = 'rejected')::int refused, count(*)::int items, sum(quantity)::int units, (array_agg(image_path order by position))[1] "firstImage", string_agg(name, ', ' order by position) summary from order_items i where i.order_id = o.id) x
    where true ${f.mine ? tx`and o.user_id = ${s.userId}` : tx``}
      ${f.q ? tx`and (o.number ilike ${"%" + f.q + "%"} or o.requester_name ilike ${"%" + f.q + "%"} or o.internal_ref ilike ${"%" + f.q + "%"} or x.summary ilike ${"%" + f.q + "%"})` : tx``}
      ${f.status ? (f.status in QUEUES ? tx`and ${inQueue(tx, f.status as Queue)}` : tx`and o.status = ${f.status}`) : tx``} ${f.regionId ? tx`and o.region_id = ${f.regionId}` : tx``} ${f.agencyId ? tx`and o.agency_id = ${f.agencyId}` : tx``}
      ${f.from ? tx`and o.placed_at >= ${f.from}::date` : tx``} ${f.to ? tx`and o.placed_at < ${f.to}::date + 1` : tx``}
    order by o.placed_at desc limit ${limit} offset ${(page - 1) * limit}`;
  const total = rows[0]?.total ?? 0;
  return { rows: rows.map(({ active, discount, shipping, vatBp, ...r }): OrderRow => { const due = amountDue({ active, discount, shipping, vatBp }); return { ...r, netCents: due.net, totalCents: due.total }; }), total, page, pages: Math.ceil(total / limit) };
});

type Address = { label?: string; name?: string; recipient?: string; line1: string; line2?: string | null; postalCode: string; city: string; country?: string };
export type OrderItem = {
  id: string; productId: string; ref: string; sku: string; name: string; variantLabel: string; image: string | null; unitCents: number; quantity: number; lineCents: number; shipped: number; status: ItemStatus; supplyMode: string; requiresApproval: boolean;
  leadMin: number; leadMax: number; components: { name: string; label: string; quantity: number }[]; slug: string | null; batDocs: { title: string; fileId: string }[];
  approval: { id: string; status: string; currentVersionId: string; approvedVersionId: string | null; decidedAt: string | null; versions: { id: string; no: number; fileId: string | null; fileName: string | null; mime: string | null; sha256: string; customization: { title: string; message: string; instructions: string }; at: string }[]; history: { action: string; actor: string; comment: string | null; at: string; versionId: string | null }[] } | null;
};
export const getOrder = (s: Session, number: string) => withUser(s, async (tx) => {
  const from = await billableFrom(tx, s);
  const [o] = await tx<(Omit<OrderRow, "refused" | "placedCents" | "items" | "units" | "firstImage" | "summary"> & { userId: string; costCenter: string | null; entity: string | null; shipTo: Address; billTo: Address; method: { name: string; leadMin: number; leadMax: number }; internalRef: string | null; comment: string | null; subtotal: number; discount: number; shipping: number; vatBp: number; vat: number; mixedPolicy: string; isDemo: boolean })[]>`
    select o.id, o.number, o.status, o.user_id "userId", o.placed_at "placedAt", o.requester_name requester, r.name region, a.name agency, cc.code "costCenter", le.name entity, o.ship_to "shipTo", o.bill_to "billTo", o.shipping_method method, o.internal_ref "internalRef", o.comment,
      o.subtotal_cents subtotal, o.discount_cents discount, o.shipping_cents shipping, o.vat_bp "vatBp", o.vat_cents vat, o.total_cents "totalCents", (o.subtotal_cents - o.discount_cents + o.shipping_cents) "netCents", ${billingLabel(tx, from)} "billingStatus", o.mixed_policy "mixedPolicy", o.is_demo "isDemo"
    from orders o left join regions r on r.id = o.region_id left join agencies a on a.id = o.agency_id left join cost_centers cc on cc.id = o.cost_center_id left join legal_entities le on le.id = o.legal_entity_id where o.number = ${number}`;
  if (!o) return null;
  const items = await tx<OrderItem[]>`
    select i.id, i.product_id "productId", i.product_ref ref, i.sku, i.name, i.variant_label "variantLabel", i.image_path image, i.unit_price_cents "unitCents", i.quantity, i.line_cents "lineCents", i.quantity_shipped shipped, i.status, i.supply_mode "supplyMode", i.requires_approval "requiresApproval", i.lead_min_days "leadMin", i.lead_max_days "leadMax", i.components,
      (select p.slug from products p where p.id = i.product_id and p.status = 'approved' and p.is_visible) slug,
      (select coalesce(jsonb_agg(jsonb_build_object('title', d.title, 'fileId', d.file_id)), '[]') from product_documents d where d.product_id = i.product_id and d.kind = 'bat' and d.file_id is not null) "batDocs",
      (select jsonb_build_object('id', a.id, 'status', a.status, 'currentVersionId', a.current_version_id, 'approvedVersionId', a.approved_version_id, 'decidedAt', a.decided_at,
        'versions', (select jsonb_agg(jsonb_build_object('id', v.id, 'no', v.version_no, 'fileId', v.file_id, 'fileName', f.original_name, 'mime', f.mime, 'sha256', v.sha256, 'customization', v.customization, 'at', v.created_at) order by v.version_no desc) from artwork_versions v left join files f on f.id = v.file_id where v.order_item_id = i.id),
        'history', (select jsonb_agg(jsonb_build_object('action', h.action, 'actor', h.actor_label, 'comment', h.comment, 'at', h.at, 'versionId', h.artwork_version_id) order by h.id) from approval_history h where h.approval_request_id = a.id)) from approval_requests a where a.order_item_id = i.id) approval
    from order_items i where i.order_id = ${o.id} order by i.position`;
  const history = await tx<{ itemId: string | null; to: ItemStatus; actor: string; comment: string | null; at: Date; name: string | null }[]>`select h.order_item_id "itemId", h.to_status "to", h.actor_label actor, h.comment, h.at, i.name from order_status_history h left join order_items i on i.id = h.order_item_id where h.order_id = ${o.id} order by h.at, h.id`;
  const shipments = await tx<{ id: string; number: string; carrier: string | null; tracking: string | null; url: string | null; status: string; shippedAt: Date; deliveredAt: Date | null; lines: { name: string; quantity: number }[] }[]>`
    select s.id, s.number, s.carrier, s.tracking_number tracking, s.tracking_url url, s.status, s.shipped_at "shippedAt", s.delivered_at "deliveredAt", (select jsonb_agg(jsonb_build_object('name', i.name || ' — ' || i.variant_label, 'quantity', si.quantity)) from shipment_items si join order_items i on i.id = si.order_item_id where si.shipment_id = s.id) lines
    from shipments s where s.order_id = ${o.id} order by s.shipped_at`;
  const invoices = await tx<{ number: string; issuedAt: string; fileId: string | null }[]>`select ir.external_number number, ir.issued_at::text "issuedAt", ir.file_id "fileId" from invoice_references ir join billing_batch_orders b on b.batch_id = ir.batch_id where b.order_id = ${o.id}`;
  const open = items.filter((i) => !isClosed(i.status)), active = open.reduce((a, i) => a + i.lineCents, 0);
  return { ...o, items, history, shipments, invoices, removed: o.subtotal - active, due: amountDue({ active: open.length ? active : null, discount: o.discount, shipping: o.shipping, vatBp: o.vatBp }) };
});
export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrder>>>;

/** Réglage « agences proposées » : sa région, sauf pour qui n'est rattaché à aucune région ou voit toutes les commandes. */
const ownRegionOnly = async (tx: Tx, s: Session) => !!s.regionId && !s.permissions.has("orders.view_all") && (await getSetting(tx, s.orgId, "orders")).agencyScope === "region";
export const checkoutOptions = (s: Session) => withUser(s, async (tx) => ({
  agencies: await tx<{ id: string; name: string; region: string }[]>`select a.id, a.name, r.name region from agencies a join regions r on r.id = a.region_id where a.organization_id = ${s.orgId} and a.is_active ${(await ownRegionOnly(tx, s)) ? tx`and a.region_id = ${s.regionId}` : tx``} order by r.name, a.name`,
  costCenters: await tx<{ id: string; code: string; name: string; agencyId: string | null }[]>`select id, code, name, agency_id "agencyId" from cost_centers where organization_id = ${s.orgId} and is_active order by code`,
  addresses: await tx<{ id: string; label: string; kind: string; agencyId: string | null; line1: string; postalCode: string; city: string }[]>`select id, label, kind, agency_id "agencyId", line1, postal_code "postalCode", city from addresses where organization_id = ${s.orgId} and is_authorized order by label`,
}));
