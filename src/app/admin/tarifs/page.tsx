import type { Metadata } from "next";
import Link from "next/link";
import { DataTable } from "@/components/admin/data-table";
import { TiersDialog } from "@/components/admin/lines-editor";
import { PageHeader } from "@/components/kit";
import { formatCents } from "@/domain/money";
import { requireUser } from "@/server/auth/session";
import { listPrices } from "@/server/services/products";
export const metadata: Metadata = { title: "Tarifs" };
export default async function Page() {
  const s = await requireUser("catalog.manage"), rows = await listPrices(s), costs = s.permissions.has("catalog.costs"), cats = [...new Set(rows.map((r) => r.category))].sort();
  return <><PageHeader title="Tarifs" intro={costs ? "Prix de vente HT par palier. Prix d'achat et marges sont internes à Fanystyle et n'apparaissent jamais côté ATALIAN." : "Prix de vente HT par palier."} />
    <DataTable caption="Tarifs" empty="Aucun tarif." placeholder="Produit, référence" size={40} filters={[{ key: "cat", label: "Toutes les catégories", options: cats.map((c) => [c, c]) }]} cols={[{ label: "Produit", sort: true }, { label: "Paliers HT" }, ...(costs ? [{ label: "Prix d'achat", right: true, sort: true }, { label: "Marge au plus bas palier", right: true, sort: true }, { label: "Fournisseur", sort: true }] : []), { label: "Action", hide: true, right: true }]}
      rows={rows.map((p) => { const low = p.tiers.length ? Math.min(...p.tiers.map((t) => t.unitCents)) : null, m = p.cost != null && low ? Math.round(((low - p.cost) / low) * 100) : null; return { id: p.id, tags: { cat: p.category }, search: `${p.name} ${p.ref} ${p.supplier ?? ""}`, sort: [p.name, "", ...(costs ? [p.cost ?? -1, m ?? -999, p.supplier ?? ""] : [])], cells: [<span key="n"><Link href={`/admin/produits/${p.id}`} className="font-medium hover:text-orange-deep">{p.name}</Link><span className="block text-sm text-grey">{p.ref}, {p.category}</span></span>, <ul key="t" className="tnum flex flex-wrap gap-x-5 gap-y-1">{p.tiers.map((t) => <li key={t.minQty}><span className="text-sm text-grey">dès {t.minQty}</span> <strong className="font-semibold">{formatCents(t.unitCents)}</strong></li>)}</ul>, ...(costs ? [p.cost == null ? "—" : formatCents(p.cost), m == null ? "—" : <span key="m" className={m < 15 ? "font-semibold text-bad" : ""}>{m} %</span>, p.supplier ?? "—"] : []), <div key="a" className="flex justify-end"><TiersDialog productId={p.id} name={p.name} tiers={p.tiers} /></div>] }; })} /></>;
}
