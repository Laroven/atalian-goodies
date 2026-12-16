/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { FileText } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DecisionForm } from "@/components/admin/decision-form";
import { FormDialog } from "@/components/admin/form-dialog";
import { Badge, Crumbs, Notice, PageHeader } from "@/components/kit";
import { ApprovalHistory, OrderInfo, Panel } from "@/components/order/parts";
import { APPROVAL_STATUS } from "@/domain/labels";
import { dateTime, uuidOr } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { approvalOrderNumber } from "@/server/services/approvals";
import { fileUrl } from "@/server/services/files";
import { getOrder } from "@/server/services/orders";
import { artworkAction } from "../../actions";
export const metadata: Metadata = { title: "Validation" };
export default async function Page({ params }: PageProps<"/admin/validations/[id]">) {
  const s = await requireUser(["approvals.review", "orders.view_all"]), id = uuidOr((await params).id), ref = id ? await approvalOrderNumber(s, id) : null, o = ref && (await getOrder(s, ref.number)), i = o?.items.find((x) => x.id === ref!.itemId), a = i?.approval;
  if (!o || !i || !a) notFound();
  const v = a.versions[0]!, st = APPROVAL_STATUS[a.status]!, canPrepare = s.permissions.has("artwork.prepare") && ["pending_approval", "changes_requested", "validated"].includes(i.status);
  return (
    <><Crumbs items={[["Validations", "/admin/validations"], [v.customization.title]]} /><PageHeader title={v.customization.title} intro={<>{i.name}, {i.quantity} ex., commande {o.number} <Badge tone={st.tone} className="ml-2">{a.status === "pending" && !v.fileId ? "Visuel à composer" : st.label}</Badge></>}>{canPrepare && <FormDialog label={v.fileId ? "Déposer une version corrigée" : "Déposer le visuel"} variant="default" size="default" title={v.fileId ? "Nouvelle version du visuel" : "Visuel composé par Fanystyle"} description="Le service communication est prévenu et décide avant toute production." notice={a.status === "approved" ? "Ce visuel est déjà validé. Le remplacer annule l'accord." : undefined} fields={[{ name: "file", label: "Fichier du visuel", type: "file", hint: "PDF, PNG, JPG ou WebP, 20 Mo maximum." }, { name: "note", label: "Note pour la communication", type: "long", optional: true }]} hidden={{ itemId: i.id }} action={artworkAction} submit="Envoyer en validation" success="Version envoyée en validation." />}</PageHeader>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]"><div className="space-y-6">
        {a.versions.map((x, k) => <Panel key={x.id} title={`Version ${x.no}${k === 0 ? ` — ${{ pending: v.fileId ? "à examiner" : "visuel à composer", approved: "approuvée", rejected: "refusée", changes_requested: "modification demandée", cancelled: "annulée" }[a.status] ?? ""}` : ""}`} action={<span className="text-sm text-grey">{dateTime(x.at)}</span>}><div className="grid gap-6 md:grid-cols-2"><dl className="space-y-4"><div><dt className="text-sm text-grey">Message à faire figurer</dt><dd className="mt-0.5 font-medium whitespace-pre-line">{x.customization.message}</dd></div>{x.customization.instructions && <div><dt className="text-sm text-grey">Consignes</dt><dd className="mt-0.5 whitespace-pre-line">{x.customization.instructions}</dd></div>}</dl>
          {x.fileId ? <a href={fileUrl(x.fileId, s.userId)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-line hover:border-night/30">{x.mime?.startsWith("image/") && <img src={fileUrl(x.fileId, s.userId)} alt={`Visuel de la version ${x.no}`} className="max-h-96 w-full bg-surface object-contain" />}<span className="flex items-center gap-2 p-3 font-medium"><FileText className="size-5 text-orange-deep" />{x.fileName}</span></a> : <Notice>Aucun fichier joint : le visuel sera composé par Fanystyle à partir de ces consignes.</Notice>}</div></Panel>)}
        <Panel title="Historique"><ApprovalHistory a={a} /></Panel></div>
        <aside className="space-y-6">{a.status === "pending" && s.permissions.has("approvals.review") ? <Panel title="Votre décision"><DecisionForm requestId={a.id} versionId={a.currentVersionId} version={v.no} hasFile={!!v.fileId} /></Panel> : <Notice tone={a.status === "approved" ? "ok" : "info"}>{a.status === "pending" ? (v.fileId ? "En attente de la décision du service communication." : "En attente du visuel composé par Fanystyle.") : a.status === "changes_requested" ? "En attente d'une nouvelle version du demandeur." : a.status === "cancelled" ? "La commande a été annulée : aucune décision n'est attendue." : `Décision rendue le ${dateTime(a.decidedAt!)}.`}</Notice>}<Panel title="Commande"><p className="mb-4 text-sm"><span className="block text-grey">Demandeur</span><strong className="font-medium">{o.requester}</strong></p><OrderInfo o={o} /></Panel></aside></div></>
  );
}
