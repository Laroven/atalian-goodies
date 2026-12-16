/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { ExternalLink, FileText, PackageCheck, Truck } from "lucide-react";
import Link from "next/link";
import { cn } from "cn";
import { APPROVAL_ACTION } from "@/domain/labels";
import { formatCents } from "@/domain/money";
import { isClosed, STATUS } from "@/domain/order-state";
import { dateTime, delay, longDate } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { fileUrl } from "@/server/services/files";
import type { OrderDetail, OrderItem } from "@/server/services/orders";
import { Badge, StatusBadge } from "../kit";

export const Panel = ({ title, children, action, className }: { title: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) => <section className={cn("panel", className)}><div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5"><h2 className="text-base font-bold">{title}</h2>{action}</div><div className="p-5">{children}</div></section>;

const STEPS = ["Reçue", "Validée", "En préparation", "Expédiée", "Livrée"];
/** Position dans le parcours, déduite du statut réel. Une commande close n'affiche pas de progression. */
export function Progress({ status }: { status: OrderDetail["status"] }) {
  if (status === "cancelled" || status === "rejected") return null;
  const at = { received: 0, pending_approval: 0, changes_requested: 0, validated: 1, sourcing: 2, preparing: 2, in_production: 2, ready: 2, partially_shipped: 3, shipped: 3, delivered: 4 }[status as string] ?? 0;
  return (
    <ol className="grid grid-cols-5 gap-1.5 sm:gap-2" aria-label="Avancement de la commande">
      {STEPS.map((s, i) => <li key={s} aria-current={i === at ? "step" : undefined}><span className={cn("block h-1.5 rounded-full", i <= at ? "bg-orange" : "bg-line")} /><span className={cn("mt-2 hidden text-sm sm:block", i === at ? "font-semibold" : "text-grey")}>{s}</span></li>)}
      <li className="col-span-5 mt-1 text-sm font-semibold sm:hidden">{STEPS[at]}</li>
    </ol>
  );
}
export const ItemRow = ({ i, userId, children }: { i: OrderItem; userId: string; children?: React.ReactNode }) => {
  const v = i.approval?.versions[0];
  return (
    <li className="grid grid-cols-[4.5rem_1fr] gap-4 py-5 sm:grid-cols-[5.5rem_1fr_auto]">
      <img src={mediaUrl(i.image, 160)} alt="" width={88} height={88} className="aspect-square w-full rounded-lg bg-surface object-cover" />
      <div className="min-w-0">
        <p className="font-semibold">{i.slug ? <Link href={`/produits/${i.slug}`} className="hover:text-orange-deep">{i.name}</Link> : i.name}</p>
        <p className="text-sm text-grey">{i.variantLabel}, réf. {i.sku}</p>
        <p className="mt-2 flex flex-wrap items-center gap-2"><StatusBadge status={i.status} />{i.shipped > 0 && i.shipped < i.quantity && <span className="text-sm text-grey">{i.shipped} sur {i.quantity} expédiés</span>}</p>
        {i.components.length > 0 && <p className="mt-2 text-sm text-grey">Contient : {i.components.map((c) => `${c.quantity > 1 ? `${c.quantity} × ` : ""}${c.name}`).join(", ")}</p>}
        {v && <div className="mt-3 rounded-lg bg-surface px-4 py-3 text-sm"><p><strong className="font-semibold">{v.customization.title}</strong> <span className="text-grey">version {v.no}</span></p><p className="mt-1 whitespace-pre-line">{v.customization.message}</p>{v.customization.instructions && <p className="mt-1 text-grey">Consignes : {v.customization.instructions}</p>}{v.fileId && <a href={fileUrl(v.fileId, userId)} target="_blank" rel="noreferrer" className="link mt-2 inline-flex items-center gap-1.5"><FileText className="size-4" />{v.fileName}</a>}</div>}
        {children}
      </div>
      <div className="tnum col-start-2 sm:col-start-auto sm:text-right">{isClosed(i.status) ? <><p className="text-grey line-through">{formatCents(i.lineCents)} HT</p><p className="text-sm text-grey">Non facturé</p></> : <><p className="font-bold">{formatCents(i.lineCents)} HT</p><p className="text-sm text-grey">{i.quantity} × {formatCents(i.unitCents)}</p></>}{!["shipped", "delivered", "cancelled", "rejected"].includes(i.status) && <p className="mt-1 text-sm text-grey">{delay(i.leadMin, i.leadMax)}</p>}</div>
    </li>
  );
};
export const ApprovalHistory = ({ a }: { a: NonNullable<OrderItem["approval"]> }) => <ol className="space-y-3 text-sm">{a.history.map((h, k) => <li key={k} className="border-l-2 border-line pl-4"><p className="font-semibold">{APPROVAL_ACTION[h.action]}</p><p className="text-grey">{h.actor}, {dateTime(h.at)}</p>{h.comment && <p className="mt-1">{h.comment}</p>}</li>)}</ol>;
export const Timeline = ({ o }: { o: OrderDetail }) => (
  <ol className="space-y-4">{[...o.history].reverse().map((h, k) => <li key={k} className="relative border-l-2 border-line pl-5 text-sm before:absolute before:top-1.5 before:-left-[5px] before:size-2 before:rounded-full before:bg-grey first:before:bg-orange"><p className="font-semibold">{STATUS[h.to]?.label ?? h.to}</p><p className="text-grey">{h.name ? `${h.name}, ` : ""}{dateTime(h.at)}</p>{h.comment && <p className="mt-1">{h.comment}</p>}</li>)}</ol>
);
export const Shipments = ({ o, action }: { o: OrderDetail; action?: (id: string, status: string) => React.ReactNode }) => (
  <ul className="divide-y divide-line">{o.shipments.map((s) => (
    <li key={s.id} className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3"><p className="flex items-center gap-2.5 font-semibold">{s.status === "delivered" ? <PackageCheck className="size-5 text-leaf-deep" /> : <Truck className="size-5 text-cyan-deep" />}{s.number}</p><Badge tone={s.status === "delivered" ? "ok" : "info"}>{s.status === "delivered" ? `Livrée le ${longDate(s.deliveredAt!)}` : `Expédiée le ${longDate(s.shippedAt)}`}</Badge></div>
      <p className="mt-2 text-sm text-grey">{s.carrier ?? "Transporteur non renseigné"}{s.tracking ? `, suivi ${s.tracking}` : ", sans numéro de suivi"}{s.url && <a href={s.url} target="_blank" rel="noreferrer" className="link ml-2 inline-flex items-center gap-1">Suivre le colis<ExternalLink className="size-3.5" /></a>}</p>
      <ul className="mt-2 text-sm">{s.lines.map((l) => <li key={l.name}>{l.quantity} × {l.name}</li>)}</ul>{action?.(s.id, s.status)}
    </li>))}</ul>
);
export const OrderInfo = ({ o }: { o: OrderDetail }) => (
  <dl className="space-y-4 text-sm">{([["Livraison", <>{o.shipTo.recipient && <>{o.shipTo.recipient}<br /></>}{o.shipTo.label && <>{o.shipTo.label}<br /></>}{o.shipTo.line1}{o.shipTo.line2 && `, ${o.shipTo.line2}`}<br />{o.shipTo.postalCode} {o.shipTo.city}</>], ["Mode", `${o.method.name}, ${delay(o.method.leadMin, o.method.leadMax)} après préparation`], ["Rattachement", [o.agency, o.region, o.entity].filter(Boolean).join(", ")], ["Centre de coût", o.costCenter], ["Référence interne", o.internalRef], ["Facturation", o.billTo.name], ["Commentaire", o.comment]] as [string, React.ReactNode][]).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-grey">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
);
