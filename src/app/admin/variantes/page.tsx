import type { Metadata } from "next";
import Link from "next/link";
import { DataTable } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { Badge, PageHeader } from "@/components/kit";
import { centsToInput, formatCents } from "@/domain/money";
import { requireUser } from "@/server/auth/session";
import { listVariants } from "@/server/services/products";
import { variantAction } from "../actions";
export const metadata: Metadata = { title: "Variantes" };
export default async function Page() {
  const s = await requireUser("catalog.manage"), rows = await listVariants(s);
  return <><PageHeader title="Variantes" intro="Couleurs, tailles et formats de tous les produits. Pour en créer, ouvrez la fiche du produit." /><DataTable caption="Variantes" empty="Aucune variante." placeholder="Produit, SKU, couleur" size={40} filters={[{ key: "active", label: "Toutes", options: [["1", "Actives"], ["0", "Désactivées"]] }]} cols={[{ label: "Produit", sort: true }, { label: "Variante", sort: true }, { label: "SKU", sort: true }, { label: "Écart de prix", right: true, sort: true }, { label: "Disponible", right: true, sort: true }, { label: "État" }, { label: "Action", hide: true, right: true }]} rows={rows.map((v) => ({ id: v.id, muted: !v.active, tags: { active: v.active ? "1" : "0" }, search: `${v.product} ${v.ref} ${v.sku} ${v.label}`, sort: [v.product, v.label, v.sku, v.delta, v.available], cells: [<Link key="p" href={`/admin/produits/${v.productId}`} className="font-medium hover:text-orange-deep">{v.product}</Link>, <span key="l" className="flex items-center gap-2.5">{v.hex && <span aria-hidden className="size-4 rounded-full border border-night/20" style={{ background: v.hex }} />}{v.label}</span>, v.sku, v.delta ? `${v.delta > 0 ? "+" : ""}${formatCents(v.delta)}` : "Aucun", v.isKit ? "Selon le kit" : v.available, <Badge key="a" tone={v.active ? "ok" : "mute"}>{v.active ? "Active" : "Désactivée"}</Badge>, <div key="e" className="flex justify-end"><FormDialog label="Modifier" srLabel={`${v.product} ${v.label}`} title={`${v.product} : ${v.label}`} fields={[{ name: "label", label: "Libellé", half: true }, { name: "sku", label: "SKU", half: true }, { name: "delta", label: "Écart de prix HT (€)", half: true, hint: "Ajouté au tarif du produit. Négatif possible." }, { name: "active", label: "Variante active", type: "check" }]} values={{ ...v, delta: (v.delta < 0 ? "-" : "") + centsToInput(Math.abs(v.delta)) }} hidden={{ id: v.id }} action={variantAction} /></div>] }))} /></>;
}
