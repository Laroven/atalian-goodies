/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { Check, Gift } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";
import { Crumbs, Empty } from "@/components/kit";
import { Intro } from "@/components/shop/intro";
import { availability } from "@/components/shop/product-card";
import { buttonVariants } from "@/components/ui/button";
import { formatCents } from "@/domain/money";
import { mediaUrl } from "@/lib/media";
import { requireUser } from "@/server/auth/session";
import { getProduct, listProducts } from "@/server/services/catalog";
import { loadContent } from "@/server/services/settings";
export const metadata: Metadata = { title: "Kits de bienvenue" };
export default async function Page() {
  const s = await requireUser("catalog.view"), [[c], list] = await Promise.all([loadContent(s, "kits.intro"), listProducts(s, { category: "kits-de-bienvenue", limit: 24 })]);
  const kits = (await Promise.all(list.items.map((k) => getProduct(s, k.slug)))).filter((k) => !!k);
  return (
    <div className="wrap pt-6">
      <Crumbs items={[["Accueil", "/"], ["Kits de bienvenue"]]} /><Intro title={c!.title!} text={c!.text!} image={c!.image} />
      {!kits.length && <Empty icon={Gift} title="Aucun kit disponible pour l'instant">Les kits apparaîtront ici dès leur publication.</Empty>}
      <div className="grid gap-6 xl:grid-cols-2">
        {kits.map((k) => { const a = availability(k); return (
          <article key={k.id} className="panel grid overflow-hidden sm:grid-cols-[1fr_1.15fr]">
            <Link href={`/produits/${k.slug}`} tabIndex={-1} aria-hidden className="block bg-[#F3F4F6]"><img src={mediaUrl(k.image, 960)} alt="" width={960} height={960} className="aspect-square size-full object-cover" /></Link>
            <div className="flex flex-col p-6">
              <h2 className="text-xl font-bold"><Link href={`/produits/${k.slug}`} className="hover:text-orange-deep">{k.name}</Link></h2><p className="mt-1 text-grey">{k.short}</p>
              <ul className="mt-5 space-y-2">{k.components.map((x) => <li key={x.slug + x.label} className="flex items-start gap-2.5"><Check className="mt-1 size-4 shrink-0 text-leaf-deep" /><span>{x.quantity > 1 && `${x.quantity} × `}{x.name}</span></li>)}</ul>
              <div className="mt-auto pt-6"><p className="text-sm text-grey">À partir de <span className="tnum text-lg font-bold text-orange-deep">{formatCents(k.fromCents)} HT</span></p><p className="mt-1 flex items-center gap-1.5 text-sm text-grey"><span aria-hidden className={cn("size-2 rounded-full", a.dot)} />{a.label}, minimum {k.min}</p><Link href={`/produits/${k.slug}`} className={buttonVariants({ className: "mt-4 w-full" })}>Voir et commander<span className="sr-only"> {k.name}</span></Link></div>
            </div>
          </article>); })}
      </div>
    </div>
  );
}
