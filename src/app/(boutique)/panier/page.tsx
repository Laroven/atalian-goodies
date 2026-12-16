import { ShoppingCart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, Empty, Notice, PageHeader, Totals } from "@/components/kit";
import { CartRow } from "@/components/shop/cart-view";
import { buttonVariants } from "@/components/ui/button";
import { plural, str } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { getCart, reorderLeftovers } from "@/server/services/cart";
export const metadata: Metadata = { title: "Panier" };
export default async function Page({ searchParams }: PageProps<"/panier">) {
  const s = await requireUser("orders.create"), c = await getCart(s), approvals = c.lines.filter((l) => l.approval).length, mixed = approvals > 0 && approvals < c.lines.length, from = str((await searchParams).reprise)?.slice(0, 40), left = from ? await reorderLeftovers(s, from) : [];
  return (
    <div className="wrap pt-6">
      <Crumbs items={[["Accueil", "/"], ["Panier"]]} /><PageHeader title="Panier" intro={c.lines.length ? plural(c.lines.length, "article") : undefined} />
      {left.length > 0 && <Notice tone="warn" className="mb-6"><strong>{plural(left.length, "article")} de la commande {from} à traiter à part.</strong><ul className="mt-2 space-y-1">{left.map((i) => <li key={i.id}>{i.name} : {!i.slug ? "n'est plus au catalogue." : i.custom ? <>une nouvelle demande est nécessaire. <Link href={`/produits/${i.slug}?reprise=${i.id}`} className="link">Reprendre la demande</Link></> : <>non ajouté. <Link href={`/produits/${i.slug}`} className="link">Voir l&apos;article</Link></>}</li>)}</ul></Notice>}
      {!c.lines.length ? <Empty icon={ShoppingCart} title="Votre panier est vide" action={<><Link href="/catalogue" className={buttonVariants()}>Parcourir le catalogue</Link><Link href="/commandes" className={buttonVariants({ variant: "outline" })}>Recommander</Link></>}>Ajoutez des articles ou repartez d&apos;une commande passée.</Empty> : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
          <div>
            {approvals > 0 && <Notice tone="warn" className="mb-2">{!mixed ? "Votre commande partira en production après validation du service communication." : c.mixedPolicy === "split" ? "Les articles soumis à validation attendront l'accord du service communication. Les autres sont traités sans attendre." : "Toute la commande attendra l'accord du service communication."}</Notice>}
            <ul className="divide-y divide-line border-b border-line">{c.lines.map((l) => <CartRow key={l.id} l={l} />)}</ul>
          </div>
          <aside className="panel p-6 lg:sticky lg:top-40"><h2 className="mb-4 text-lg font-bold">Récapitulatif</h2><Totals t={c.totals} vatBp={c.vatBp} showTtc={c.showTtc} shippingLabel="Livraison estimée" />
            {c.ready ? <Link href="/commande" className={buttonVariants({ size: "lg", className: "mt-6 w-full" })}>Passer commande</Link> : <p className="mt-6 rounded-lg bg-bad-tint px-4 py-3 text-sm font-medium text-bad">Corrigez les articles signalés pour continuer.</p>}
            <p className="mt-3 text-sm text-grey">Aucun paiement en ligne. La commande est facturée selon les modalités convenues.</p></aside>
        </div>
      )}
    </div>
  );
}
