import { Megaphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, Empty, PageHeader } from "@/components/kit";
import { Grid } from "@/components/shop/product-card";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/server/auth/session";
import { listProducts } from "@/server/services/catalog";
import { loadContent } from "@/server/services/settings";
export const metadata: Metadata = { title: "Supports de communication" };
const STEPS = [["Vous préparez la demande", "Titre, message, consignes et fichier éventuel, directement sur la fiche du support."], ["La communication valide", "Le visuel est approuvé, ou une modification vous est demandée avec un commentaire."], ["Fanystyle fabrique et livre", "La production ne démarre qu'après l'accord. Vous suivez chaque étape dans vos commandes."]];
export default async function Page() {
  const s = await requireUser("catalog.view"), [[c], list] = await Promise.all([loadContent(s, "supports.intro"), listProducts(s, { category: "supports-de-communication", limit: 24 })]);
  return (
    <div className="wrap pt-6">
      <Crumbs items={[["Accueil", "/"], ["Supports de communication"]]} />
      <PageHeader title={c!.title!} intro={c!.text!}><Link href="/personnalisation" className={buttonVariants()}>Demander un support sur mesure</Link></PageHeader>
      {list.items.length ? <Grid items={list.items} eager={4} /> : <Empty icon={Megaphone} title="Aucun support disponible">Les supports apparaîtront ici dès leur publication.</Empty>}
      <section className="mt-14"><h2 className="text-xl font-bold">Comment se passe la validation</h2>
        <ol className="mt-5 grid gap-6 md:grid-cols-3">{STEPS.map(([t, d], i) => <li key={t} className="border-t-[3px] border-orange pt-4"><p className="font-semibold">{i + 1}. {t}</p><p className="mt-1 text-grey">{d}</p></li>)}</ol></section>
    </div>
  );
}
