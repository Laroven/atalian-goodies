import { CircleCheck, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumbs, Notice, PageHeader, StatusBadge, Totals } from "@/components/kit";
import { CancelOrder, Reorder, Resubmit } from "@/components/order/owner-actions";
import { ApprovalHistory, ItemRow, OrderInfo, Panel, Progress, Shipments, Timeline } from "@/components/order/parts";
import { isCancellableByUser, isClosed } from "@/domain/order-state";
import { longDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { fileUrl } from "@/server/services/files";
import { getOrder } from "@/server/services/orders";
export const metadata: Metadata = { title: "Suivi de commande" };
export default async function Page({ params, searchParams }: PageProps<"/commandes/[number]">) {
  const s = await requireUser(["orders.view_own", "orders.view_region", "orders.view_all"]), o = await getOrder(s, (await params).number);
  if (!o) notFound();
  const mine = o.userId === s.userId, open = o.items.filter((i) => !isClosed(i.status)), last = o.items.flatMap((i) => i.approval?.history ?? []).findLast((h) => h.action === "changes_requested");
  return (
    <div className="wrap pt-6">
      <Crumbs items={[["Accueil", "/"], ["Mes commandes", "/commandes"], [o.number]]} />
      {(await searchParams).confirmation && mine && <div role="status" className="mb-8 flex gap-4 rounded-2xl bg-leaf-tint p-6"><CircleCheck className="size-8 shrink-0 text-leaf-deep" strokeWidth={1.7} /><div><p className="font-heading text-xl font-bold">Votre commande est enregistrée</p><p className="mt-1 text-grey">Numéro {o.number}. {o.status === "pending_approval" ? "Le service communication a été prévenu, vous recevrez sa décision ici." : "L'équipe Fanystyle prend le relais, vous serez prévenu à chaque étape."}</p></div></div>}
      <PageHeader title={`Commande ${o.number}`} intro={<>Passée le {longDate(o.placedAt)}{!mine && ` par ${o.requester}`} <span className="ml-2"><StatusBadge status={o.status} /></span></>}>{mine && <><Reorder number={o.number} />{open.length > 0 && open.every((i) => isCancellableByUser(i.status)) && <CancelOrder number={o.number} />}</>}</PageHeader>
      <Progress status={o.status} />
      {o.status === "changes_requested" && last && <Notice tone="warn" className="mt-6"><strong>Modification demandée :</strong> {last.comment}</Notice>}
      {o.items.filter((i) => i.status === "rejected").map((i) => { const no = i.approval?.history.findLast((h) => h.action === "rejected"); return (
        <Notice key={i.id} tone="bad" className="mt-6"><strong>{i.name} refusé par le service communication.</strong> {no?.comment && <>Motif : {no.comment}</>}<span className="mt-1 block">Cet article n&apos;est pas facturé. Le reste de la commande n&apos;est pas concerné.</span>{mine && i.slug && <Link href={`/produits/${i.slug}?reprise=${i.id}`} className="link mt-2 inline-block font-semibold">Refaire une demande</Link>}</Notice>); })}
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-8">
          <Panel title="Articles"><ul className="-my-5 divide-y divide-line">{o.items.map((i) => { const v = i.approval?.versions[0]; return <ItemRow key={i.id} i={i} userId={s.userId}>{i.approval && v && <><details className="mt-3 text-sm"><summary className="link w-fit">Historique de la validation</summary><div className="mt-3"><ApprovalHistory a={i.approval} /></div></details>{mine && ["pending_approval", "changes_requested", "validated"].includes(i.status) && <Resubmit itemId={i.id} value={v.customization} keepFileId={v.fileId} fileName={v.fileName} approved={i.approval.status === "approved"} />}</>}</ItemRow>; })}</ul></Panel>
          {o.shipments.length > 0 && <Panel title="Livraisons"><Shipments o={o} /></Panel>}
          <Panel title="Suivi"><Timeline o={o} /></Panel>
        </div>
        <aside className="space-y-8"><Panel title="Montant"><Totals t={{ subtotal: o.subtotal, removed: o.removed, discount: o.discount, ...o.due }} vatBp={o.vatBp} showTtc /></Panel><Panel title="Informations"><OrderInfo o={o} /></Panel>
          {o.invoices.length > 0 && <Panel title="Factures"><ul className="space-y-2 text-sm">{o.invoices.map((i) => <li key={i.number}>{i.fileId ? <a href={fileUrl(i.fileId, s.userId)} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-2"><FileText className="size-4" />{i.number}</a> : <strong>{i.number}</strong>}, {longDate(i.issuedAt)}</li>)}</ul></Panel>}
          <p className="text-sm text-grey">Une question sur cette commande ? <Link href="/aide" className="link">Contacter l&apos;équipe</Link></p></aside>
      </div>
    </div>
  );
}
