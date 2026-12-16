import "server-only";
import { z } from "zod";
import { DomainError } from "@/domain/errors";
import { REQUEST_STATUS } from "@/domain/labels";
import type { Session } from "../auth/accounts";
import { withService, withUser } from "../db";
import { audit } from "./audit";
import { notify } from "./notify";

export const requestSchema = z.object({
  kind: z.enum(["missing_product", "customization"]), title: z.string().trim().min(3, "Indiquez un nom ou un titre.").max(120), description: z.string().trim().min(10, "Décrivez votre besoin en quelques mots.").max(2000),
  quantity: z.union([z.literal("").transform(() => null), z.coerce.number().int().min(1, "Quantité invalide.").max(1_000_000)]),
  wantedAt: z.union([z.literal("").transform(() => null), z.iso.date()]), link: z.union([z.literal("").transform(() => null), z.url({ protocol: /^https?$/, message: "Lien invalide." }).max(500)]),
  productId: z.union([z.literal("").transform(() => null), z.uuid()]),
});
export const createRequest = (s: Session, i: z.output<typeof requestSchema>, fileId: string | null) => withService(async (tx) => {
  if (i.productId && !(await tx`select 1 from products where id = ${i.productId} and organization_id = ${s.orgId} and status = 'approved'`).length) throw new DomainError("Produit introuvable.");
  const [r] = await tx<{ id: string }[]>`insert into product_requests (organization_id, kind, user_id, region_id, product_id, title, description, quantity, wanted_at, link, file_id)
    values (${s.orgId}, ${i.kind}, ${s.userId}, ${s.regionId}, ${i.productId}, ${i.title}, ${i.description}, ${i.quantity}, ${i.wantedAt}, ${i.link}, ${fileId}) returning id`;
  await audit(tx, s, "request.created", "product_request", r!.id, { type: i.kind });
  await notify(tx, { orgId: s.orgId, event: "request.created", key: r!.id, title: `${i.kind === "customization" ? "Demande de personnalisation" : "Demande de produit"} : ${i.title}`, body: `Par ${s.name}${i.quantity ? `, ${i.quantity} unités` : ""}.`, link: "/admin/demandes", exceptUserId: s.userId });
});
export type RequestRow = { id: string; kind: string; title: string; description: string; quantity: number | null; wantedAt: string | null; link: string | null; fileId: string | null; status: string; answer: string | null; requester: string | null; region: string | null; product: string | null; draftRef: string | null; draftId: string | null; createdAt: Date };
export const listRequests = (s: Session, mine: boolean) => withUser(s, (tx) => tx<RequestRow[]>`select q.id, q.kind, q.title, q.description, q.quantity, q.wanted_at::text "wantedAt", q.link, q.file_id "fileId", q.status, q.answer, p.full_name requester, r.name region, pr.name product, d.ref "draftRef", d.id "draftId", q.created_at "createdAt"
  from product_requests q left join profiles p on p.id = q.user_id left join regions r on r.id = q.region_id left join products pr on pr.id = q.product_id left join products d on d.id = q.draft_product_id ${mine ? tx`where q.user_id = ${s.userId}` : tx``} order by q.created_at desc limit 300`);
export const updateRequest = (s: Session, id: string, status: string, answer: string) => withService(async (tx) => {
  if (!(status in REQUEST_STATUS)) throw new DomainError("Statut inconnu.");
  if (status === "refused" && answer.trim().length < 3) throw new DomainError("Expliquez le refus au demandeur.");
  const [r] = await tx<{ user_id: string; title: string; kind: string }[]>`update product_requests set status = ${status}, answer = ${answer.trim() || null} where id = ${id} and organization_id = ${s.orgId} returning user_id, title, kind`;
  if (!r) throw new DomainError("Demande introuvable.", "not_found");
  await audit(tx, s, "request.updated", "product_request", id, { statut: status });
  await notify(tx, { orgId: s.orgId, event: "request.updated", key: `${id}:${status}`, title: `Votre demande « ${r.title} » : ${REQUEST_STATUS[status]!.label}`, body: answer.trim(), link: r.kind === "customization" ? "/personnalisation" : "/produit-manquant", userIds: [r.user_id], exceptUserId: s.userId });
});
export const draftFromRequest = (s: Session, id: string) => withService(async (tx) => {
  const [r] = await tx<{ title: string; description: string; draft_product_id: string | null }[]>`select title, description, draft_product_id from product_requests where id = ${id} and organization_id = ${s.orgId} for update`;
  if (!r) throw new DomainError("Demande introuvable.", "not_found");
  if (r.draft_product_id) return { id: r.draft_product_id };
  const [c] = await tx<{ id: string }[]>`select id from categories where organization_id = ${s.orgId} and is_active order by position limit 1`;
  const code = id.slice(0, 6).toUpperCase();
  const [p] = await tx<{ id: string }[]>`insert into products (organization_id, category_id, ref, slug, name, short_description, status) values (${s.orgId}, ${c!.id}, ${"DEM-" + code}, ${"demande-" + code.toLowerCase()}, ${r.title}, ${r.description.slice(0, 200)}, 'draft') returning id`;
  await tx`update product_requests set draft_product_id = ${p!.id}, status = case when status in ('new','analysis') then 'sourcing' else status end where id = ${id}`;
  await audit(tx, s, "product.drafted_from_request", "product", p!.id, { demande: id });
  return { id: p!.id };
});
export const listGaps = (s: Session) => withUser(s, (tx) => tx<{ id: string; label: string; occurrences: number; status: string; first: Date; last: Date }[]>`select id, label, occurrences, status, first_seen_at "first", last_seen_at "last" from search_gaps where organization_id = ${s.orgId} order by (status = 'new') desc, occurrences desc, last_seen_at desc limit 300`);
/** Répartition régionale agrégée, sans aucun lien avec une personne. */
export const gapRegions = (s: Session) => withService((tx) => tx<{ gapId: string; region: string; n: number }[]>`select e.gap_id "gapId", coalesce(r.name, 'Non précisée') region, count(*)::int n from search_events e left join regions r on r.id = e.region_id where e.organization_id = ${s.orgId} group by 1, 2 order by 3 desc`);
export const setGapStatus = (s: Session, id: string, status: "new" | "in_progress" | "resolved" | "ignored") => withService(async (tx) => {
  await tx`update search_gaps set status = ${status} where id = ${id} and organization_id = ${s.orgId}`;
  await audit(tx, s, "search_gap.updated", "search_gap", id, { statut: status });
});
