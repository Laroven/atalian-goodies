import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/form-dialog";
import { DataTable } from "@/components/admin/data-table";
import { Badge, PageHeader } from "@/components/kit";
import { Panel } from "@/components/order/parts";
import { plural, shortDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listShipments, readyOrders } from "@/server/services/shipments";
import { deliveredAction } from "../actions";
export const metadata: Metadata = { title: "Livraisons" };
export default async function Page() {
  const s = await requireUser(["shipments.manage", "orders.view_all"]), [rows, ready] = await Promise.all([listShipments(s), readyOrders(s)]), manage = s.permissions.has("shipments.manage");
  return (
    <><PageHeader title="Livraisons" intro="Transporteur et numéro de suivi sont saisis manuellement. Aucune connexion transporteur n'est active." />
      <Panel title={`Prêtes à expédier (${ready.length})`} className="mb-6">{ready.length ? <ul className="-my-2 divide-y divide-line">{ready.map((r) => <li key={r.number} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><Link href={`/admin/commandes/${r.number}`} className="font-semibold hover:text-orange-deep">{r.number}</Link><span className="block text-sm text-grey">{r.requester}, {r.agency}, {plural(r.units, "unité")}</span></span><Link href={`/admin/commandes/${r.number}`} className="link text-sm">{manage ? "Préparer l'expédition" : "Voir"}</Link></li>)}</ul> : <p className="text-grey">Rien à expédier pour le moment.</p>}</Panel>
      <DataTable caption="Expéditions" empty="Aucune expédition enregistrée." filters={[{ key: "status", label: "Tous les états", options: [["shipped", "En route"], ["delivered", "Livrées"]] }]} cols={[{ label: "Expédition", sort: true }, { label: "Commande", sort: true }, { label: "Destination" }, { label: "Transporteur" }, { label: "Unités", right: true, sort: true }, { label: "Expédiée le", sort: true }, { label: "État", sort: true }, { label: "Action", hide: true, right: true }]}
        rows={rows.map((r) => ({ id: r.id, tags: { status: r.status }, search: `${r.number} ${r.order} ${r.requester} ${r.city} ${r.carrier} ${r.tracking}`, sort: [r.number, r.order, "", "", r.units, +new Date(r.shippedAt), r.status], cells: [<strong key="n" className="font-semibold whitespace-nowrap">{r.number}</strong>, <Link key="o" href={`/admin/commandes/${r.order}`} className="link whitespace-nowrap">{r.order}</Link>, <span key="d">{r.agency ?? r.requester}<span className="block text-sm text-grey">{r.city}</span></span>, <span key="c">{r.carrier ?? "Non renseigné"}<span className="block text-sm text-grey">{r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="link">{r.tracking ?? "Suivre"}</a> : (r.tracking ?? "Sans suivi")}</span></span>, r.units, shortDate(r.shippedAt), <Badge key="s" tone={r.status === "delivered" ? "ok" : "info"}>{r.status === "delivered" ? `Livrée le ${shortDate(r.deliveredAt!)}` : "En route"}</Badge>, manage && r.status === "shipped" ? <ActionButton key="a" label="Confirmer la livraison" input={r.id} action={deliveredAction} success="Livraison confirmée." confirm={{ title: `Confirmer la livraison ${r.number} ?`, text: "À faire uniquement après confirmation du destinataire ou du transporteur." }} /> : null] }))} /></>
  );
}
