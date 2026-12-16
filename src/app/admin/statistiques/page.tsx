import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SpendChart } from "@/components/admin/charts";
import { ExportLinks, Ranking, Stat } from "@/components/admin/kit";
import { Notice, PageHeader } from "@/components/kit";
import { Panel } from "@/components/order/parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatCents } from "@/domain/money";
import { ALL_STATUSES, STATUS } from "@/domain/order-state";
import { dayOr, isoDay, plural, str, uuidOr } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listAgencies, listCategoryOptions, listProductOptions, listRegions } from "@/server/services/reference";
import { dashboard } from "@/server/services/stats";
export const metadata: Metadata = { title: "Statistiques" };
const shift = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10), change = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);
export default async function Page({ searchParams }: PageProps<"/admin/statistiques">) {
  const s = await requireUser(["stats.view", "stats.view_region"]), q = await searchParams, all = s.permissions.has("stats.view"), today = isoDay(new Date());
  let from = dayOr(q.du, shift(today, -89))!, to = dayOr(q.au, today)!; const swapped = from > to; if (swapped) [from, to] = [to, from];
  const f = { from, to, regionId: uuidOr(q.region), agencyId: uuidOr(q.agence), categoryId: uuidOr(q.categorie), productId: uuidOr(q.produit), status: ALL_STATUSES.includes(str(q.statut) as never) ? str(q.statut) : "" };
  const [d, regions, agencies, cats, products] = await Promise.all([dashboard(s, f), listRegions(s), listAgencies(s), listCategoryOptions(s), listProductOptions(s)]), k = d.kpi;
  const sel = (name: string, label: string, value: string | undefined, opts: readonly { id: string; name: string }[]) => <select name={name} aria-label={label} defaultValue={value ?? ""} className="field h-10 w-auto max-w-56 text-sm"><option value="">{label}</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>;
  const presets: [string, number][] = [["30 jours", 29], ["90 jours", 89], ["12 mois", 364]];
  return (
    <><PageHeader title="Statistiques" intro={all ? "Calculées sur les commandes réelles de la plateforme. Dépenses hors taxes et hors livraison." : "Commandes de votre région. Dépenses hors taxes et hors livraison."}>{s.permissions.has("exports.run") && <ExportLinks type="statistiques" params={f} />}</PageHeader>
      <form className="panel mb-6 flex flex-wrap items-center gap-2.5 p-3"><label className="flex items-center gap-2 text-sm">Du<input type="date" name="du" defaultValue={from} max={today} className="field h-10 w-auto text-sm" /></label><label className="flex items-center gap-2 text-sm">au<input type="date" name="au" defaultValue={to} max={today} className="field h-10 w-auto text-sm" /></label>{all && sel("region", "Toutes les régions", f.regionId, regions)}{sel("agence", "Toutes les agences", f.agencyId, all ? agencies : agencies.filter((a) => a.regionId === s.regionId))}{sel("categorie", "Toutes les catégories", f.categoryId, cats)}{sel("produit", "Tous les produits", f.productId, products)}{sel("statut", "Tous les statuts", f.status, ALL_STATUSES.map((x) => ({ id: x, name: STATUS[x].label })))}
        <Button type="submit" variant="dark" size="sm" className="h-10"><Search />Appliquer</Button><span className="flex gap-1">{presets.map(([l, n]) => <Link key={l} href={`/admin/statistiques?du=${shift(today, -n)}&au=${today}`} className={buttonVariants({ variant: "ghost", size: "sm", className: "h-10" })}>{l}</Link>)}</span></form>
      {swapped && <Notice className="mb-6">Les dates étaient inversées : elles ont été remises dans l&apos;ordre.</Notice>}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Stat label="Dépense HT" value={formatCents(k.spend)} delta={change(k.spend, d.prev.spend)} note="Pas de période précédente comparable" /><Stat label="Commandes" value={k.orders.toLocaleString("fr-FR")} delta={change(k.orders, d.prev.orders)} note="Pas de période précédente comparable" /><Stat label="Panier moyen HT" value={formatCents(k.basket)} note="Hors commandes annulées" /><Stat label="Délai moyen avant expédition" value={k.days == null ? "—" : `${k.days.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} j`} note={k.days == null ? "Aucune expédition sur la période" : "Entre commande et expédition"} /></div>
      <Panel title={`Dépense HT par ${{ day: "jour", week: "semaine", month: "mois" }[d.unit]}`} className="mb-6"><SpendChart data={[...d.series]} unit={d.unit as "day"} /></Panel>
      <div className="grid items-start gap-6 xl:grid-cols-2"><div className="space-y-6">{all && <Panel title="Dépense par région"><Ranking unit="Région" rows={d.regions.map((r) => ({ label: r.label, value: r.spend, text: formatCents(r.spend), note: plural(r.orders, "commande") }))} /></Panel>}<Panel title="Produits les plus commandés"><Ranking unit="Produit" rows={d.products.map((r) => ({ label: r.label, value: r.spend, text: formatCents(r.spend), note: plural(r.units, "unité") }))} /></Panel></div><Panel title="Dépense par agence"><Ranking unit="Agence" rows={d.agencies.map((r) => ({ label: r.label, value: r.spend, text: formatCents(r.spend), note: plural(r.orders, "commande") }))} /></Panel></div></>
  );
}
