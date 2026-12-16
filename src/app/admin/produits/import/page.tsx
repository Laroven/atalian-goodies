import { Download } from "lucide-react";
import type { Metadata } from "next";
import { ImportForm } from "@/components/admin/import-form";
import { Crumbs, PageHeader } from "@/components/kit";
import { Panel } from "@/components/order/parts";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/server/auth/session";
export const metadata: Metadata = { title: "Import de produits" };
const COLS: [string, string][] = [["reference", "Identifiant unique, répété pour chaque variante"], ["nom", "Nom affiché"], ["categorie", "Nom ou identifiant d'une catégorie existante"], ["description_courte", "Une phrase"], ["prix_ht", "Prix unitaire, ex. 12,50"], ["quantite_min", "Quantité minimale"], ["multiple", "Multiple de commande"], ["variante", "Ex. Bleu nuit — L"], ["sku", "Référence de la variante"]];
export default async function Page() {
  await requireUser("catalog.manage");
  return <><Crumbs items={[["Produits", "/admin/produits"], ["Import"]]} /><PageHeader title="Importer des produits"><a href="/api/exports/modele-import?format=csv" download className={buttonVariants({ variant: "outline" })}><Download />Télécharger le modèle</a></PageHeader><div className="grid items-start gap-6 lg:grid-cols-2"><Panel title="Fichier"><ImportForm /></Panel><Panel title="Colonnes attendues"><dl className="space-y-2.5 text-sm">{COLS.map(([k, v]) => <div key={k} className="grid grid-cols-[10rem_1fr] gap-3"><dt><code className="font-semibold">{k}</code></dt><dd className="text-grey">{v}</dd></div>)}</dl></Panel></div></>;
}
