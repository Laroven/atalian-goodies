import { FileText, Printer } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/form-dialog";
import { AdvanceAll, ItemStatusForm, ShipDialog } from "@/components/admin/order-actions";
import { Crumbs, FromMap, Notice, PageHeader, StatusBadge, Totals } from "@/components/kit";
import { ItemRow, OrderInfo, Panel, Progress, Shipments, Timeline } from "@/components/order/parts";
import { buttonVariants } from "@/components/ui/button";
import { BILLING_STATUS, SUPPLY_MODE } from "@/domain/labels";
import { blockedByApproval, BULK_STEPS, isShippable, nextStatuses, previousStatus } from "@/domain/order-state";
import { longDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { fileUrl } from "@/server/services/files";
import { getOrder } from "@/server/services/orders";
import { deliveredAction } from "../../actions";
export const metadata: Metadata = { title: "Commande" };
export default async function Page({ params }: PageProps<"/admin/commandes/[number]">) {
  const s = await requireUser(["orders.view_region", "orders.view_all", "orders.manage"]), o = await getOrder(s, (await params).number);
  if (!o) notFound();
  const manage = s.permissions.has("orders.manage"), ship = s.permissions.has("shipments.manage"), blocked = blockedByApproval(o.mixedPolicy as "split" | "block", o.items.map((i) => i.status)), ready = blocked ? [] : o.items.filter((i) => isShippable(i.status)), steps = manage && !blocked ? BULK_STEPS.map((b) => ({ ...b, n: o.items.filter((i) => b.from.includes(i.status)).length })).filter((b) => b.n > 1) : [];
  return (
    <><Crumbs items={[["Commandes", "/admin/commandes"], [o.number]]} />
      <PageHeader title={`Commande ${o.number}`} intro={<>Passée le {longDate(o.placedAt)} par {o.requester} <span className="ml-2 inline-flex gap-2"><StatusBadge status={o.status} /><FromMap map={BILLING_STATUS} value={o.billingStatus} /></span></>}>{o.shipments.length > 0 && <Link href={`/bon-de-livraison/${o.number}`} target="_blank" className={buttonVariants({ variant: "outline" })}><Printer />Bon de livraison</Link>}{ship && ready.length > 0 && <ShipDialog number={o.number} items={ready.map((i) => ({ id: i.id, name: `${i.name}, ${i.variantLabel}`, left: i.quantity - i.shipped }))} />}</PageHeader>
      {o.isDemo && <Notice className="mb-6">Commande fictive issue du jeu de démonstration.</Notice>}{blocked && <Notice tone="warn" className="mb-6">La règle de panier mixte bloque toute la commande tant que la validation communication est en attente.</Notice>}
      <div className="panel mb-8 p-5"><Progress status={o.status} /></div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6"><Panel title="Articles">{steps.length > 0 && <div className="-mt-1 mb-5 flex flex-wrap gap-2 border-b border-line pb-5">{steps.map((b) => <AdvanceAll key={b.to} number={o.number} to={b.to} count={b.n} label={b.label} />)}</div>}<ul className="-my-5 divide-y divide-line">{o.items.map((i) => { const next = nextStatuses(i.status); return <ItemRow key={i.id} i={i} userId={s.userId}><p className="mt-2 text-sm text-grey">{SUPPLY_MODE[i.supplyMode]}</p>{i.batDocs.map((d) => <a key={d.fileId} href={fileUrl(d.fileId, s.userId)} target="_blank" rel="noreferrer" className="link mt-1 inline-flex items-center gap-1.5 text-sm"><FileText className="size-4" />{d.title}</a>)}{i.approval && <p className="mt-2 text-sm"><Link href={`/admin/validations/${i.approval.id}`} className="link">Ouvrir le dossier de validation</Link></p>}{manage && !blocked && next.length > 0 && <ItemStatusForm itemId={i.id} name={i.name} next={next} back={previousStatus(i.status, i.requiresApproval)} />}</ItemRow>; })}</ul></Panel>
          {o.shipments.length > 0 && <Panel title="Livraisons"><Shipments o={o} action={(id, st) => ship && st === "shipped" ? <div className="mt-3"><ActionButton label="Confirmer la livraison" input={id} action={deliveredAction} success="Livraison confirmée." confirm={{ title: "Confirmer la livraison ?", text: "À faire uniquement après confirmation du destinataire ou du transporteur." }} /></div> : null} /></Panel>}</div>
        <aside className="space-y-6"><Panel title="Montant"><Totals t={{ subtotal: o.subtotal, removed: o.removed, discount: o.discount, ...o.due }} vatBp={o.vatBp} showTtc /></Panel><Panel title="Informations"><OrderInfo o={o} /></Panel><Panel title="Historique"><Timeline o={o} /></Panel></aside>
      </div></>
  );
}
