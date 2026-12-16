import { Paperclip } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DataTable } from "@/components/admin/data-table";
import { ActionButton, FormDialog } from "@/components/admin/form-dialog";
import { FromMap, PageHeader } from "@/components/kit";
import { REQUEST_STATUS } from "@/domain/labels";
import { shortDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { fileUrl } from "@/server/services/files";
import { listRequests } from "@/server/services/needs";
import { draftAction, requestStatusAction } from "../actions";
export const metadata: Metadata = { title: "Demandes de produits" };
export default async function Page() {
  const s = await requireUser("requests.manage"), rows = await listRequests(s, false), catalog = s.permissions.has("catalog.manage");
  return <><PageHeader title="Demandes de produits" intro="Produits manquants et personnalisations. Le demandeur est prévenu à chaque changement." /><DataTable caption="Demandes" empty="Aucune demande reçue." filters={[{ key: "status", label: "Tous les états", options: Object.entries(REQUEST_STATUS).map(([k, v]) => [k, v.label]) }, { key: "kind", label: "Tous les types", options: [["missing_product", "Produit manquant"], ["customization", "Personnalisation"]] }]} cols={[{ label: "Demande", sort: true, className: "min-w-72" }, { label: "Demandeur", sort: true }, { label: "Quantité", right: true, sort: true }, { label: "Reçue le", sort: true }, { label: "État", sort: true }, { label: "Actions", hide: true, right: true }]}
    rows={rows.map((r) => ({ id: r.id, tags: { status: r.status, kind: r.kind }, search: `${r.title} ${r.description} ${r.requester} ${r.region}`, sort: [r.title, r.requester, r.quantity ?? 0, +new Date(r.createdAt), r.status], cells: [<div key="t"><p className="font-semibold">{r.title}</p><p className="mt-0.5 max-w-lg text-sm text-grey">{r.description}</p><p className="mt-1 flex flex-wrap gap-x-4 text-sm">{r.product && <span>Article : {r.product}</span>}{r.wantedAt && <span>Souhaité le {shortDate(r.wantedAt)}</span>}{r.link && <a href={r.link} target="_blank" rel="noreferrer nofollow" className="link">Lien d&apos;exemple</a>}{r.fileId && <a href={fileUrl(r.fileId, s.userId)} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1"><Paperclip className="size-3.5" />Fichier</a>}{r.draftId && catalog && <Link href={`/admin/produits/${r.draftId}`} className="link">Brouillon {r.draftRef}</Link>}</p>{r.answer && <p className="mt-1 text-sm">Réponse : {r.answer}</p>}</div>, <span key="r">{r.requester}<span className="block text-sm text-grey">{r.region}</span></span>, r.quantity ?? "—", shortDate(r.createdAt), <FromMap key="s" map={REQUEST_STATUS} value={r.status} />, <div key="a" className="flex justify-end gap-2"><FormDialog label="Traiter" srLabel={r.title} title={r.title} description={r.description} fields={[{ name: "status", label: "État", type: "select", options: Object.entries(REQUEST_STATUS).map(([k, v]) => [k, v.label]) }, { name: "answer", label: "Réponse au demandeur", type: "long", optional: true, hint: "Obligatoire en cas de refus." }]} values={{ status: r.status, answer: r.answer }} hidden={{ id: r.id }} action={requestStatusAction} success="Demande mise à jour." />{catalog && !r.draftId && r.kind === "missing_product" && !["refused", "archived"].includes(r.status) && <ActionButton label="Créer le brouillon" input={r.id} action={draftAction} go="/admin/produits" success="Brouillon créé." />}</div>] }))} /></>;
}
