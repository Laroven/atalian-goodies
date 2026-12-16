/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { FileUp, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DataTable } from "@/components/admin/data-table";
import { ExportLinks } from "@/components/admin/kit";
import { Badge, FromMap, PageHeader } from "@/components/kit";
import { buttonVariants } from "@/components/ui/button";
import { PRODUCT_STATUS, STOCKED, SUPPLY_MODE } from "@/domain/labels";
import { formatCents } from "@/domain/money";
import { str } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { requireUser } from "@/server/auth/session";
import { listAdminProducts } from "@/server/services/products";
export const metadata: Metadata = { title: "Produits" };
export default async function Page({ searchParams }: PageProps<"/admin/produits">) {
  const s = await requireUser(["catalog.manage", "sustainability.review"]), rows = await listAdminProducts(s, {}), manage = s.permissions.has("catalog.manage"), cats = [...new Set(rows.map((r) => r.category))].sort();
  return (
    <><PageHeader title="Produits" intro="Un produit n'apparaît au catalogue qu'une fois son dossier RSE vérifié et validé.">{s.permissions.has("exports.run") && <ExportLinks type="produits" />}{manage && <><Link href="/admin/produits/import" className={buttonVariants({ variant: "outline" })}><FileUp />Importer</Link><Link href="/admin/produits/nouveau" className={buttonVariants()}><Plus />Nouveau produit</Link></>}</PageHeader>
      <DataTable caption="Produits" empty="Aucun produit." placeholder="Nom, référence" initial={{ status: str((await searchParams).statut) }} filters={[{ key: "status", label: "Tous les statuts", options: Object.entries(PRODUCT_STATUS).map(([k, v]) => [k, v.label]) }, { key: "cat", label: "Toutes les catégories", options: cats.map((c) => [c, c]) }]} cols={[{ label: "Produit", sort: true }, { label: "Catégorie", sort: true }, { label: "Statut", sort: true }, { label: "Approvisionnement", sort: true }, { label: "Disponible", right: true, sort: true }, { label: "Dès (HT)", right: true, sort: true }]}
        rows={rows.map((p) => ({ id: p.id, muted: p.status === "archived", tags: { status: p.status, cat: p.category }, search: `${p.name} ${p.ref} ${p.category}`, sort: [p.name, p.category, PRODUCT_STATUS[p.status]!.label, SUPPLY_MODE[p.supplyMode]!, p.available, p.fromCents ?? 0], cells: [<div key="p" className="flex min-w-56 items-center gap-3"><img src={mediaUrl(p.image, 160)} alt="" width={48} height={48} loading="lazy" className="size-12 rounded-lg bg-surface object-cover" /><span><Link href={`/admin/produits/${p.id}`} className="font-semibold hover:text-orange-deep">{p.name}</Link><span className="block text-sm text-grey">{p.ref}{p.variants > 1 && `, ${p.variants} variantes`}{p.isKit && ", kit"}</span></span></div>, p.category, <span key="s" className="flex flex-wrap gap-1.5"><FromMap map={PRODUCT_STATUS} value={p.status} />{!p.visible && <Badge>Masqué</Badge>}</span>, SUPPLY_MODE[p.supplyMode], STOCKED.includes(p.supplyMode) ? p.available : "Sans objet", p.fromCents == null ? "—" : formatCents(p.fromCents)] }))} /></>
  );
}
