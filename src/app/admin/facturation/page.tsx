import { FilePlus2, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DataTable } from "@/components/admin/data-table";
import { ActionButton } from "@/components/admin/form-dialog";
import { ExportLinks } from "@/components/admin/kit";
import { FromMap, Notice, PageHeader } from "@/components/kit";
import { Panel } from "@/components/order/parts";
import { Button } from "@/components/ui/button";
import { BATCH_STATUS, BILLING_SCOPE } from "@/domain/labels";
import { formatCents } from "@/domain/money";
import { dayOr, isoDay, plural, shortDate, str } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { withUser } from "@/server/db";
import { batchSchema, listBatches, previewBatches } from "@/server/services/billing";
import { getSetting } from "@/server/services/settings";
import { createBatchesAction } from "../actions";
export const metadata: Metadata = { title: "Facturation" };
export default async function Page({ searchParams }: PageProps<"/admin/facturation">) {
  const s = await requireUser("billing.view"), q = await searchParams, manage = s.permissions.has("billing.manage"), [cfg, batches] = await Promise.all([withUser(s, (tx) => getSetting(tx, s.orgId, "billing")), listBatches(s)]), today = isoDay(new Date()), [y, m] = today.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m - 1, 0)), from = dayOr(q.du, `${last.getUTCFullYear()}-${String(last.getUTCMonth() + 1).padStart(2, "0")}-01`)!, to = dayOr(q.au, last.toISOString().slice(0, 10))!, scope = str(q.groupe) in BILLING_SCOPE ? str(q.groupe) : cfg.scope;
  const input = batchSchema.safeParse({ scope, from, to }), preview = input.success ? await previewBatches(s, input.data) : [], total = preview.reduce((a, g) => a + g.net, 0);
  return (
    <><PageHeader title="Facturation" intro="La plateforme prépare et exporte les éléments à facturer. Les factures officielles sont émises par le logiciel de gestion de Fanystyle." />
      <Panel title="Commandes à facturer" className="mb-6"><form className="flex flex-wrap items-end gap-3"><label className="grid text-sm font-semibold">Du<input type="date" name="du" defaultValue={from} className="field mt-1.5 h-10 w-auto font-normal" /></label><label className="grid text-sm font-semibold">Au<input type="date" name="au" defaultValue={to} className="field mt-1.5 h-10 w-auto font-normal" /></label><label className="grid text-sm font-semibold">Regrouper<select name="groupe" defaultValue={scope} className="field mt-1.5 h-10 w-auto font-normal">{Object.entries(BILLING_SCOPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label><Button type="submit" variant="dark" size="sm" className="h-10"><Search />Afficher</Button></form>
        {!input.success && <Notice tone="bad" className="mt-4">{input.error.issues[0]!.message}</Notice>}
        {input.success && (preview.length ? <><div className="mt-5 overflow-x-auto"><table className="w-full text-[.9375rem]"><thead><tr className="border-b border-line"><th className="th pl-0">Regroupement</th><th className="th text-right">Commandes</th><th className="th text-right">HT</th><th className="th text-right">TVA</th><th className="th pr-0 text-right">TTC</th></tr></thead><tbody className="tnum divide-y divide-line">{preview.map((g) => <tr key={g.label}><td className="td pl-0"><details><summary className="font-medium">{g.label}</summary><ul className="mt-2 space-y-1 text-sm text-grey">{g.orders.map((o) => <li key={o.id}><Link href={`/admin/commandes/${o.number}`} className="link">{o.number}</Link>, {shortDate(o.placedAt)}, {o.requester}, {formatCents(o.net)} HT</li>)}</ul></details></td><td className="td text-right align-top">{g.orders.length}</td><td className="td text-right align-top font-semibold">{formatCents(g.net)}</td><td className="td text-right align-top">{formatCents(g.vat)}</td><td className="td pr-0 text-right align-top">{formatCents(g.total)}</td></tr>)}</tbody></table></div>{manage && <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4"><p>{plural(preview.length, "regroupement")}, <strong>{formatCents(total)} HT</strong></p><ActionButton label="Créer les regroupements" icon={<FilePlus2 />} variant="default" size="default" input={{ scope, from, to }} action={createBatchesAction} confirm={{ title: "Créer les regroupements ?", text: "Ces commandes seront rattachées à un regroupement et ne pourront pas être facturées deux fois. Vous pourrez l'annuler avant export." }} success="Regroupements créés." /></div>}</> : <p className="mt-5 text-grey">Aucune commande à facturer sur cette période.</p>)}</Panel>
      <DataTable caption="Regroupements" empty="Aucun regroupement créé." filters={[{ key: "status", label: "Tous les états", options: Object.entries(BATCH_STATUS).map(([k, v]) => [k, v.label]) }]} cols={[{ label: "Regroupement", sort: true }, { label: "Périmètre", sort: true }, { label: "Période", sort: true }, { label: "Commandes", right: true, sort: true }, { label: "Total HT", right: true, sort: true }, { label: "Facture", sort: true }, { label: "État", sort: true }, { label: "Export", hide: true, right: true }]}
        rows={batches.map((b) => ({ id: b.id, muted: b.status === "cancelled", tags: { status: b.status }, search: `${b.number} ${b.label} ${b.invoice}`, sort: [b.number, b.label, b.from, b.orders, b.net, b.invoice, b.status], cells: [<Link key="n" href={`/admin/facturation/${b.id}`} className="font-semibold hover:text-orange-deep">{b.number}</Link>, <span key="l">{b.label}<span className="block text-sm text-grey">{BILLING_SCOPE[b.scope]}</span></span>, `${shortDate(b.from)} au ${shortDate(b.to)}`, b.orders, formatCents(b.net), b.invoice ?? "—", <FromMap key="s" map={BATCH_STATUS} value={b.status} />, b.status !== "cancelled" && s.permissions.has("exports.run") ? <div key="e" className="flex justify-end gap-2"><ExportLinks type="facturation" params={{ id: b.id }} /></div> : null] }))} /></>
  );
}
