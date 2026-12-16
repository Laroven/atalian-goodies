import "server-only";
import { z } from "zod";
import { DomainError } from "@/domain/errors";
import type { ItemStatus } from "@/domain/order-state";
import type { Session } from "../auth/accounts";
import { withService, withUser, type Tx } from "../db";
import { audit } from "./audit";
import { notify } from "./notify";
import { addHistory, addVersion, notifyArtwork, refreshOrder, stockDemands } from "./orders";
import { getSetting } from "./settings";
import { releaseItem, reserve } from "./stock";

export const customizationSchema = z.object({
  title: z.string().trim().min(3, "Donnez un titre à votre demande.").max(120),
  message: z.string().trim().min(2, "Indiquez le message à faire figurer.").max(1000),
  instructions: z.string().trim().max(1500),
});
export const decisionSchema = z.object({
  requestId: z.uuid(), versionId: z.uuid(), decision: z.enum(["approved", "rejected", "changes_requested"]), comment: z.string().trim().max(1500),
}).refine((d) => d.decision === "approved" || d.comment.length >= 3, { path: ["comment"], message: "Un commentaire est obligatoire pour refuser ou demander une modification." });

type Locked = { id: string; status: string; current_version_id: string; sha256: string; file_id: string | null; customization: z.output<typeof customizationSchema>; item_id: string; item_status: ItemStatus; order_id: string; number: string; user_id: string; name: string; supply_mode: string; variant_id: string; quantity: number; components: { variantId: string; quantity: number; name: string }[]; versions: number };
const lock = async (tx: Tx, orgId: string, by: { request: string } | { item: string }) => {
  const [r] = await tx<Locked[]>`select a.id, a.status, a.current_version_id, v.sha256, v.file_id, v.customization, i.id item_id, i.status item_status, o.id order_id, o.number, o.user_id, i.name, i.supply_mode, i.variant_id, i.quantity, i.components, (select count(*)::int from artwork_versions x where x.order_item_id = i.id) versions
    from approval_requests a join order_items i on i.id = a.order_item_id join orders o on o.id = i.order_id join artwork_versions v on v.id = a.current_version_id
    where a.organization_id = ${orgId} and ${"request" in by ? tx`a.id = ${by.request}` : tx`i.id = ${by.item}`} for update of o, i, a`;
  if (!r) throw new DomainError("Demande introuvable.", "not_found");
  return r;
};
const setItem = async (tx: Tx, s: Session, r: Locked, to: ItemStatus, comment?: string) => {
  if (r.item_status === to) return;
  await tx`update order_items set status = ${to} where id = ${r.item_id}`;
  await addHistory(tx, s, { orderId: r.order_id, itemId: r.item_id, from: r.item_status, to, comment });
};

export const decide = (s: Session, d: z.output<typeof decisionSchema>) => withService(async (tx) => {
  const r = await lock(tx, s.orgId, { request: d.requestId });
  if (r.status !== "pending" || r.item_status !== "pending_approval") throw new DomainError("Cette demande a déjà été traitée ou la commande a été annulée.", "conflict");
  // Le valideur approuve la version qu'il a réellement consultée, jamais une version déposée entre-temps.
  if (r.current_version_id !== d.versionId) throw new DomainError("Une nouvelle version vient d'être déposée. Consultez-la avant de décider.", "conflict");
  const ok = d.decision === "approved";
  if (ok && !r.file_id) throw new DomainError("Aucun visuel n'est encore joint : l'accord porte sur un visuel réel, pas sur une consigne.", "conflict");
  await tx`update approval_requests set status = ${d.decision}, decided_by = ${s.userId}, decided_at = now(), approved_version_id = ${ok ? r.current_version_id : null}, approved_sha256 = ${ok ? r.sha256 : null} where id = ${r.id}`;
  await tx`insert into approval_history (approval_request_id, action, actor_id, actor_label, comment, artwork_version_id) values (${r.id}, ${d.decision}, ${s.userId}, ${s.name}, ${d.comment || null}, ${r.current_version_id})`;
  await setItem(tx, s, r, ok ? "validated" : d.decision === "rejected" ? "rejected" : "changes_requested", d.comment);
  const order = { id: r.order_id, number: r.number };
  if (d.decision === "rejected") await releaseItem(tx, s, order, r.item_id);
  if (ok && (await getSetting(tx, s.orgId, "orders")).reserveOn === "approval" && !(await tx`select 1 from stock_reservations where order_item_id = ${r.item_id} and status = 'active'`).length)
    await reserve(tx, s, order, stockDemands(r.item_id, r));
  await audit(tx, s, `approval.${d.decision}`, "approval_request", r.id, { commande: r.number, version: r.versions, empreinte: r.sha256 });
  const title = { approved: "Visuel validé", rejected: "Demande refusée", changes_requested: "Modification demandée" }[d.decision];
  await notify(tx, { orgId: s.orgId, event: `approval.${d.decision}`, key: `${r.id}:${r.versions}`, title: `${title} — ${r.number}`, body: d.comment || `${r.name} peut passer en production.`, link: `/commandes/${r.number}`, userIds: [r.user_id], exceptUserId: s.userId });
  await refreshOrder(tx, s, r.order_id);
  return { number: r.number };
});

/** Nouvelle version. Toute approbation antérieure est annulée : la validation repart de zéro. */
async function newVersion(tx: Tx, s: Session, r: Locked, customization: z.output<typeof customizationSchema>, fileId: string | null) {
  if (!["pending_approval", "changes_requested", "validated"].includes(r.item_status)) throw new DomainError("Le visuel ne peut plus être modifié : la ligne est déjà engagée ou clôturée.", "conflict");
  const v = await addVersion(tx, s, r.item_id, customization, fileId);
  if (r.status === "approved") await tx`insert into approval_history (approval_request_id, action, actor_id, actor_label, comment, artwork_version_id) values (${r.id}, 'invalidated', ${s.userId}, ${s.name}, 'Visuel modifié après validation', ${r.current_version_id})`;
  await tx`update approval_requests set status = 'pending', current_version_id = ${v}, approved_version_id = null, approved_sha256 = null, decided_by = null, decided_at = null where id = ${r.id}`;
  await tx`insert into approval_history (approval_request_id, action, actor_id, actor_label, artwork_version_id) values (${r.id}, 'resubmitted', ${s.userId}, ${s.name}, ${v})`;
  await setItem(tx, s, r, "pending_approval");
  await audit(tx, s, "approval.resubmitted", "approval_request", r.id, { commande: r.number, version: r.versions + 1 });
  await notifyArtwork(tx, s, { requestId: r.id, version: r.versions + 1, hasFile: !!fileId, number: r.number, product: r.name });
  await refreshOrder(tx, s, r.order_id);
}
/** Par le demandeur. */
export const resubmit = (s: Session, itemId: string, customization: z.output<typeof customizationSchema>, fileId: string | null) => withService(async (tx) => {
  const r = await lock(tx, s.orgId, { item: itemId });
  if (r.user_id !== s.userId) throw new DomainError("Seul le demandeur peut déposer une nouvelle version.", "forbidden");
  // Fichier déposé par le demandeur, ou déjà présent dans une version de cette même ligne (visuel composé par Fanystyle).
  if (fileId && !(await tx`select 1 from files f where f.id = ${fileId} and (f.uploaded_by = ${s.userId} or exists (select 1 from artwork_versions v where v.file_id = f.id and v.order_item_id = ${itemId}))`).length) throw new DomainError("Fichier introuvable.");
  await newVersion(tx, s, r, customization, fileId);
});
/** Par le graphisme Fanystyle : le visuel composé ou corrigé est soumis à la communication comme n'importe quelle version. */
export const prepareArtwork = (s: Session, itemId: string, fileId: string, note: string) => withService(async (tx) => {
  if (!s.permissions.has("artwork.prepare")) throw new DomainError("Vous n'avez pas l'autorisation de déposer un visuel.", "forbidden");
  const r = await lock(tx, s.orgId, { item: itemId });
  if (!(await tx`select 1 from files where id = ${fileId} and uploaded_by = ${s.userId} and kind = 'artwork'`).length) throw new DomainError("Fichier introuvable.");
  await newVersion(tx, s, r, { ...r.customization, instructions: note || r.customization.instructions }, fileId);
});

export const listApprovals = (s: Session, status?: string) => withUser(s, (tx) => tx<{ id: string; status: string; number: string; requester: string; region: string | null; product: string; quantity: number; title: string; image: string | null; at: Date; decidedAt: Date | null; version: number; hasFile: boolean }[]>`
  select a.id, a.status, o.number, o.requester_name requester, r.name region, i.name product, i.quantity, v.customization->>'title' title, i.image_path image, v.created_at at, a.decided_at "decidedAt", v.version_no version, v.file_id is not null "hasFile"
  from approval_requests a join order_items i on i.id = a.order_item_id join orders o on o.id = i.order_id left join regions r on r.id = o.region_id join artwork_versions v on v.id = a.current_version_id
  where i.status <> 'cancelled' and a.status <> 'cancelled' ${status ? tx`and a.status = ${status}` : tx``} order by (a.status = 'pending') desc, v.created_at desc limit 200`);
export const approvalOrderNumber = (s: Session, id: string) => withUser(s, async (tx) => (await tx<{ number: string; itemId: string }[]>`select o.number, i.id "itemId" from approval_requests a join order_items i on i.id = a.order_item_id join orders o on o.id = i.order_id where a.id = ${id}`)[0] ?? null);
