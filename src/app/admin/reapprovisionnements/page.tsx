import type { Metadata } from "next";
import { DataTable } from "@/components/admin/data-table";
import { ActionButton } from "@/components/admin/form-dialog";
import { ReceiveDialog, ReplenishDialog } from "@/components/admin/lines-editor";
import { FromMap, PageHeader } from "@/components/kit";
import { REPLENISHMENT_STATUS } from "@/domain/labels";
import { shortDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listSuppliers, listWarehouses } from "@/server/services/reference";
import { listReplenishments } from "@/server/services/stats";
import { variantOptions } from "@/server/services/products";
import { cancelReplenishmentAction } from "../actions";
export const metadata: Metadata = { title: "Réapprovisionnements" };
export default async function Page() {
  const s = await requireUser("replenishment.manage"), [rows, options, suppliers, warehouses] = await Promise.all([listReplenishments(s), variantOptions(s), listSuppliers(s), listWarehouses(s)]);
  return <><PageHeader title="Réapprovisionnements" intro="Commandes fournisseurs et réceptions. Information interne à Fanystyle."><ReplenishDialog options={[...options]} suppliers={[...suppliers]} warehouses={[...warehouses]} /></PageHeader>
    <DataTable caption="Réapprovisionnements" empty="Aucun réapprovisionnement." filters={[{ key: "status", label: "Tous les états", options: Object.entries(REPLENISHMENT_STATUS).map(([k, v]) => [k, v.label]) }]} cols={[{ label: "Numéro", sort: true }, { label: "Fournisseur", sort: true }, { label: "Références" }, { label: "Prévu le", sort: true }, { label: "État", sort: true }, { label: "Actions", hide: true, right: true }]}
      rows={rows.map((r) => ({ id: r.id, tags: { status: r.status }, search: `${r.number} ${r.supplier} ${r.items.map((i) => i.name).join(" ")}`, sort: [r.number, r.supplier, "", r.expectedAt, r.status], cells: [<span key="n"><strong className="font-semibold whitespace-nowrap">{r.number}</strong><span className="block text-sm text-grey">créé le {shortDate(r.createdAt)}</span></span>, <span key="s">{r.supplier}<span className="block text-sm text-grey">{r.warehouse}</span></span>, <ul key="i" className="text-sm">{r.items.map((i) => <li key={i.id}>{i.name} <span className="tnum text-grey">{i.received} sur {i.ordered}</span></li>)}</ul>, r.expectedAt ? shortDate(r.expectedAt) : "À confirmer", <FromMap key="st" map={REPLENISHMENT_STATUS} value={r.status} />, ["ordered", "partially_received"].includes(r.status) ? <div key="a" className="flex justify-end gap-2"><ReceiveDialog id={r.id} number={r.number} items={r.items} />{r.status === "ordered" && <ActionButton label="Annuler" variant="ghost" input={r.id} action={cancelReplenishmentAction} confirm={{ title: `Annuler ${r.number} ?`, text: "Les quantités attendues seront retirées." }} success="Réapprovisionnement annulé." />}</div> : null] }))} /></>;
}
