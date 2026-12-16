import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExportLinks } from "@/components/admin/kit";
import { FromMap, PageHeader, Pagination, StatusBadge } from "@/components/kit";
import { Button, buttonVariants } from "@/components/ui/button";
import { BILLING_STATUS } from "@/domain/labels";
import { formatCents } from "@/domain/money";
import { ALL_STATUSES, STATUS } from "@/domain/order-state";
import { dayOr, plural, shortDate, str, uuidOr, withParams } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { checkoutOptions, listOrders, QUEUES } from "@/server/services/orders";
import { listRegions } from "@/server/services/reference";
export const metadata: Metadata = { title: "Commandes" };
export default async function Page({ searchParams }: PageProps<"/admin/commandes">) {
  const s = await requireUser(["orders.view_region", "orders.view_all", "orders.manage"]), q = await searchParams, f = { q: str(q.q), status: str(q.statut), regionId: uuidOr(q.region), agencyId: uuidOr(q.agence), from: dayOr(q.du), to: dayOr(q.au) };
  const [r, opt, regions] = await Promise.all([listOrders(s, { ...f, page: Number(str(q.page)) || 1, limit: 30 }), checkoutOptions(s), listRegions(s)]), any = Object.values(f).some(Boolean);
  return (
    <><PageHeader title="Commandes" intro={plural(r.total, "commande")}>{s.permissions.has("exports.run") && <ExportLinks type="commandes" params={f} />}</PageHeader>
      <form className="panel mb-4 flex flex-wrap items-end gap-2.5 p-3"><input name="q" defaultValue={f.q} placeholder="Numéro, demandeur, article" aria-label="Rechercher" className="field h-10 w-full text-sm sm:w-60" /><select name="statut" aria-label="Statut" defaultValue={f.status} className="field h-10 w-auto max-w-60 text-sm"><option value="">Tous les statuts</option><optgroup label="À faire">{Object.entries(QUEUES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</optgroup><optgroup label="Statut de la commande">{ALL_STATUSES.map((x) => <option key={x} value={x}>{STATUS[x].label}</option>)}</optgroup></select>
        {!s.permissions.has("orders.view_region") || s.permissions.has("orders.view_all") ? <select name="region" aria-label="Région" defaultValue={f.regionId} className="field h-10 w-auto text-sm"><option value="">Toutes les régions</option>{regions.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select> : null}
        <select name="agence" aria-label="Agence" defaultValue={f.agencyId} className="field h-10 w-auto max-w-60 text-sm"><option value="">Toutes les agences</option>{opt.agencies.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <label className="flex items-center gap-2 text-sm">Du<input type="date" name="du" defaultValue={f.from} className="field h-10 w-auto text-sm" /></label><label className="flex items-center gap-2 text-sm">au<input type="date" name="au" defaultValue={f.to} className="field h-10 w-auto text-sm" /></label>
        <Button type="submit" variant="dark" size="sm" className="h-10"><Search />Filtrer</Button>{any && <Link href="/admin/commandes" className={buttonVariants({ variant: "ghost", size: "sm", className: "h-10" })}>Effacer</Link>}</form>
      {r.rows.length > 0 && <ul className="panel divide-y divide-line sm:hidden">{r.rows.map((o) => <li key={o.id} className="relative p-4"><p className="flex items-baseline justify-between gap-3"><Link href={`/admin/commandes/${o.number}`} className="font-semibold after:absolute after:inset-0">{o.number}</Link><span className="tnum font-semibold">{formatCents(o.netCents)} HT</span></p><p className="mt-1.5"><StatusBadge status={o.status} /></p><p className="mt-1.5 text-sm text-grey">{shortDate(o.placedAt)}, {o.requester}, {o.agency}</p><p className="mt-0.5 line-clamp-1 text-sm">{o.summary}</p></li>)}</ul>}
      <div className={`panel overflow-x-auto ${r.rows.length ? "hidden sm:block" : ""}`} role="region" aria-label="Liste des commandes" tabIndex={0}>{r.rows.length > 0 && <table className="w-full text-[.9375rem]"><thead className="bg-surface/70"><tr><th className="th">Commande</th><th className="th">Statut</th><th className="th text-right">Total HT</th>{["Demandeur", "Agence", "Articles"].map((h) => <th key={h} className="th">{h}</th>)}<th className="th hidden xl:table-cell">Facturation</th></tr></thead>
        <tbody className="divide-y divide-line">{r.rows.map((o) => <tr key={o.id} className="relative hover:bg-surface/60"><td className="td whitespace-nowrap"><Link href={`/admin/commandes/${o.number}`} className="font-semibold after:absolute after:inset-0">{o.number}</Link><span className="tnum block text-sm text-grey">{shortDate(o.placedAt)}</span></td><td className="td"><StatusBadge status={o.status} /></td><td className="td tnum text-right font-semibold whitespace-nowrap">{formatCents(o.netCents)}</td><td className="td">{o.requester}</td><td className="td min-w-44">{o.agency}<span className="block text-sm text-grey">{o.region}</span></td><td className="td max-w-72 min-w-40"><span className="line-clamp-2">{o.summary}</span></td><td className="td hidden xl:table-cell"><FromMap map={BILLING_STATUS} value={o.billingStatus} /></td></tr>)}</tbody></table>}
        {!r.rows.length && <p className="px-6 py-12 text-center text-grey">Aucune commande ne correspond à ces critères.</p>}</div>
      <Pagination page={r.page} pages={r.pages} href={(p) => withParams("/admin/commandes", q, { page: String(p) })} /></>
  );
}
