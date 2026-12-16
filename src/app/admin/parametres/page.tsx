import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SettingsForm } from "@/components/admin/settings-form";
import { PageHeader } from "@/components/kit";
import { Panel } from "@/components/order/parts";
import { BILLING_SCOPE } from "@/domain/labels";
import { requireUser } from "@/server/auth/session";
import { withUser } from "@/server/db";
import { getSetting } from "@/server/services/settings";
export const metadata: Metadata = { title: "Paramètres" };
const LINKS = [["/admin/modes-de-livraison", "Modes de livraison", "Tarifs et délais"], ["/admin/entites-de-facturation", "Entités de facturation", "Destinataires des factures"], ["/admin/entrepots", "Entrepôts", "Lieux de stockage"], ["/admin/synonymes", "Synonymes de recherche", "Rapproche le vocabulaire des équipes du catalogue"]] as const;
export default async function Page() {
  const s = await requireUser("settings.manage"), [o, b, r, h] = await withUser(s, async (tx) => [await getSetting(tx, s.orgId, "orders"), await getSetting(tx, s.orgId, "billing"), await getSetting(tx, s.orgId, "search"), await getSetting(tx, s.orgId, "support")] as const);
  return (
    <><PageHeader title="Paramètres" intro="Règles de gestion modifiables sans intervention technique. Elles s'appliquent aux prochaines commandes." />
      <nav aria-label="Référentiels" className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{LINKS.map(([href, t, d]) => <Link key={href} href={href} className="panel flex items-center justify-between gap-3 p-4 hover:border-night/30"><span><strong className="block font-semibold">{t}</strong><span className="text-sm text-grey">{d}</span></span><ChevronRight className="size-5 text-grey" /></Link>)}</nav>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title="Commandes"><SettingsForm name="orders" scale={{ vatBp: 100 }} values={{ ...o, vatBp: String(o.vatBp / 100).replace(".", ",") }} fields={[{ name: "mixedPolicy", label: "Panier avec et sans validation", type: "select", options: [["split", "Traiter les autres articles sans attendre"], ["block", "Bloquer toute la commande"]] }, { name: "reserveOn", label: "Réservation du stock soumis à validation", type: "select", options: [["order", "Dès la commande"], ["approval", "Après la validation"]] }, { name: "agencyScope", label: "Agences proposées à la commande", type: "select", options: [["region", "Celles de la région du demandeur"], ["all", "Toutes les agences"]] }, { name: "vatBp", label: "Taux de TVA (%)", half: true }, { name: "showTtc", label: "Afficher aussi les montants TTC", type: "check" }]} /></Panel>
        <Panel title="Facturation"><SettingsForm name="billing" values={b} fields={[{ name: "scope", label: "Regroupement par défaut", type: "select", options: Object.entries(BILLING_SCOPE) }, { name: "periodicity", label: "Périodicité convenue", type: "select", half: true, options: [["monthly", "Mensuelle"], ["order", "À la commande"], ["custom", "Personnalisée"]] }, { name: "billableFrom", label: "Facturable à partir de", type: "select", half: true, options: [["placed", "La commande"], ["shipped", "L'expédition"], ["delivered", "La livraison"]] }]} /></Panel>
        <Panel title="Recherches sans résultat"><SettingsForm name="search" scale={{ similarity: 0.01 }} values={{ ...r, similarity: Math.round(r.similarity * 100) }} fields={[{ name: "retentionDays", label: "Conservation (jours)", type: "number", half: true, hint: "Entre 7 et 1 825." }, { name: "alertThreshold", label: "Prévenir à partir de", type: "number", half: true, hint: "Nombre d'occurrences." }, { name: "similarity", label: "Regroupement des termes proches (%)", type: "number", half: true, hint: "Plus la valeur est haute, plus les termes doivent se ressembler." }]} /></Panel>
        <Panel title="Contact affiché dans l'aide"><SettingsForm name="support" values={h} fields={[{ name: "email", label: "E-mail du support", type: "email", half: true }, { name: "phone", label: "Téléphone", half: true, optional: true }, { name: "hours", label: "Horaires", optional: true }]} /></Panel></div></>
  );
}
