import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, FormDialog } from "@/components/admin/form-dialog";
import { ExportLinks } from "@/components/admin/kit";
import { Crumbs, FromMap, PageHeader } from "@/components/kit";
import { Panel } from "@/components/order/parts";
import { BATCH_STATUS, BILLING_SCOPE } from "@/domain/labels";
import { formatCents } from "@/domain/money";
import { isoDay, shortDate, uuidOr } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { batchLines, listBatches } from "@/server/services/billing";
import { fileUrl } from "@/server/services/files";
import { batchStatusAction, invoiceAction } from "../../actions";
export const metadata: Metadata = { title: "Regroupement" };
export default async function Page({ params }: PageProps<"/admin/facturation/[id]">) {
  const s = await requireUser("billing.view"), id = uuidOr((await params).id), b = id ? (await listBatches(s)).find((x) => x.id === id) : null;
  if (!b) notFound();
  const lines = await batchLines(s, b.id), manage = s.permissions.has("billing.manage"), orders = [...Map.groupBy(lines, (l) => l.number)];
  return (
    <><Crumbs items={[["Facturation", "/admin/facturation"], [b.number]]} /><PageHeader title={b.number} intro={<>{b.label}, {BILLING_SCOPE[b.scope]!.toLowerCase()}, du {shortDate(b.from)} au {shortDate(b.to)} <span className="ml-2"><FromMap map={BATCH_STATUS} value={b.status} /></span></>}>
      {b.status !== "cancelled" && s.permissions.has("exports.run") && <ExportLinks type="facturation" params={{ id: b.id }} />}
      {manage && b.status === "draft" && <ActionButton label="Valider" size="default" variant="default" input={{ id: b.id, to: "validated" }} action={batchStatusAction} success="Regroupement validé." />}{manage && b.status === "validated" && <ActionButton label="Marquer comme exporté" size="default" input={{ id: b.id, to: "exported" }} action={batchStatusAction} success="Regroupement marqué comme exporté." />}
      {manage && ["validated", "exported"].includes(b.status) && <FormDialog label="Associer la facture" size="default" variant="default" title="Associer la facture émise" description="Reportez la facture émise par le logiciel de gestion officiel." fields={[{ name: "externalNumber", label: "Numéro de facture", half: true }, { name: "issuedAt", label: "Date d'émission", type: "date", half: true }, { name: "file", label: "Facture", type: "file", optional: true, hint: "PDF, 20 Mo maximum." }]} values={{ issuedAt: isoDay(new Date()) }} hidden={{ batchId: b.id }} action={invoiceAction} success="Facture associée." />}
      {manage && ["draft", "validated"].includes(b.status) && <ActionButton label="Annuler" size="default" variant="destructive" input={{ id: b.id, to: "cancelled" }} action={batchStatusAction} confirm={{ title: "Annuler ce regroupement ?", text: "Les commandes redeviennent facturables." }} success="Regroupement annulé." />}</PageHeader>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]"><Panel title="Commandes">{orders.map(([n, ls]) => <div key={n} className="border-b border-line py-4 first:pt-0 last:border-0 last:pb-0"><p className="flex flex-wrap justify-between gap-2"><Link href={`/admin/commandes/${n}`} className="font-semibold hover:text-orange-deep">{n}</Link><span className="text-sm text-grey">{shortDate(ls[0]!.placed)}, {ls[0]!.requester}, {ls[0]!.agency}</span></p><table className="tnum mt-2 w-full text-sm"><tbody>{ls.map((l) => <tr key={l.sku}><td className="py-1 pr-3">{l.name}<span className="text-grey"> {l.sku}</span></td><td className="py-1 text-right whitespace-nowrap text-grey">{l.quantity} × {formatCents(l.unit)}</td><td className="w-28 py-1 text-right">{formatCents(l.line)}</td></tr>)}<tr><td className="py-1 text-grey" colSpan={2}>Livraison</td><td className="py-1 text-right">{formatCents(ls[0]!.shipping)}</td></tr></tbody></table></div>)}</Panel>
        <Panel title="Total"><dl className="tnum space-y-2"><div className="flex justify-between"><dt className="text-grey">HT</dt><dd className="font-bold">{formatCents(b.net)}</dd></div><div className="flex justify-between"><dt className="text-grey">TVA</dt><dd>{formatCents(b.vat)}</dd></div><div className="flex justify-between"><dt className="text-grey">TTC</dt><dd>{formatCents(b.total)}</dd></div></dl>{b.invoice && <p className="mt-4 border-t border-line pt-4">Facture {b.invoiceFile ? <a href={fileUrl(b.invoiceFile, s.userId)} target="_blank" rel="noreferrer" className="link">{b.invoice}</a> : <strong>{b.invoice}</strong>}</p>}</Panel></div></>
  );
}
