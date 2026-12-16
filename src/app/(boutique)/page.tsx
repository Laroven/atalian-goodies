/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { ArrowRight, BadgeCheck, CircleHelp, Heart, MessageSquarePlus, Palette, Truck } from "lucide-react";
import Link from "next/link";
import { SectionTitle } from "@/components/kit";
import { ProductCard } from "@/components/shop/product-card";
import { buttonVariants } from "@/components/ui/button";
import { mediaUrl } from "@/lib/media";
import { requireUser } from "@/server/auth/session";
import { frequentProducts, listCategories, listCriteria, listProducts } from "@/server/services/catalog";
import { loadContent } from "@/server/services/settings";

export default async function Home() {
  const s = await requireUser("catalog.view");
  const [[hero, sec, rse, missing, help], featured, favorites, fresh, cats, criteria] = await Promise.all([
    loadContent(s, "home.hero", "home.sections", "home.rse", "home.missing", "home.help"), listProducts(s, { featured: true, limit: 24 }), listProducts(s, { favorites: true, limit: 3 }), listProducts(s, { fresh: true, limit: 4 }), listCategories(s), listCriteria(s),
  ]);
  const frequent = await frequentProducts(s, 9), top = featured.items.filter((p) => !p.isKit && !p.approval).slice(0, 4), often = frequent.filter((p) => !top.some((t) => t.id === p.id)).slice(0, 4);
  return (
    <>
      <div className="wrap pt-4 sm:pt-6">
        <section className="relative isolate overflow-hidden rounded-2xl bg-orange-tint lg:h-[24.5rem]">
          <img src={mediaUrl(hero!.image, 1600)} alt="" width={1600} height={800} fetchPriority="high" className="aspect-[16/9] w-full object-cover object-right lg:absolute lg:inset-y-0 lg:right-0 lg:-z-10 lg:aspect-auto lg:h-full lg:w-[64%]" />
          {/* Découpe à 24°, l'angle des losanges du symbole officiel ; la hauteur fixe préserve l'angle. */}
          <svg aria-hidden viewBox="0 0 340 392" className="absolute inset-y-0 left-[36%] -z-10 hidden h-full lg:block">
            <path fill="#FDF1EA" d="M-2 0H168V256L-2 331.700Z" /><path fill="#EC732C" d="M-2 340 168 264.300V392H-2Z" /><path fill="#FDF1EA" d="M176 0H340V73L176 146Z" /><path fill="#FFFFFF" d="M168 0h8v392h-8zM-2 331.700 168 256v8.300L-2 340z" />
          </svg>
          <div className="flex flex-col justify-center px-6 py-8 sm:px-10 lg:h-full lg:w-[44%] lg:py-0 lg:pl-12">
            <h1 className="text-[2.1rem] leading-[1.06] font-extrabold sm:text-[2.7rem] xl:text-[3.2rem]">{hero!.title}</h1>
            <p className="mt-4 max-w-[27rem] text-[1.0625rem] leading-relaxed text-grey">{hero!.subtitle}</p>
            <Link href="/catalogue" className={buttonVariants({ size: "lg", className: "mt-7 self-start" })}>{hero!.button}<ArrowRight /></Link>
          </div>
        </section>
        <ul className="mt-5 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
          {[[Palette, "Aux couleurs du Groupe", "Marquage ATALIAN sur chaque article"], [BadgeCheck, "Dossier RSE vérifié", "Condition de publication au catalogue"], [Truck, "Livré dans votre agence", "Suivi de la commande à la réception"]].map(([I, t, d]) => { const Icon = I as typeof Truck; return <li key={t as string} className="flex items-center gap-3.5"><Icon className="size-6 shrink-0 text-orange-deep" strokeWidth={1.6} /><span><strong className="block font-semibold">{t as string}</strong><span className="text-grey">{d as string}</span></span></li>; })}
        </ul>
      </div>

      <section className="wrap mt-12" aria-label="Catégories">
        <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 xl:grid-cols-8">
          {cats.filter((c) => !c.parent && c.n > 0).map((c) => (
            <li key={c.id} className="w-32 shrink-0 snap-start sm:w-auto"><Link href={`/catalogue/${c.slug}`} className="group block text-center"><span className="block overflow-hidden rounded-xl bg-[#F3F4F6]"><img src={mediaUrl(c.image, 480)} alt="" width={240} height={240} loading="lazy" className="aspect-[5/4] w-full object-cover transition-transform duration-500 group-hover:scale-105" /></span><span className="mt-2 block text-sm leading-tight font-semibold group-hover:text-orange-deep">{c.name}</span></Link></li>
          ))}
        </ul>
      </section>

      <div className="wrap mt-14 grid gap-x-10 gap-y-12 xl:grid-cols-[1fr_17.5rem]">
        <div className="min-w-0 space-y-12">
          {!top.length && !often.length && <div className="rounded-xl border border-dashed border-input p-8 text-center"><p className="font-semibold">Le catalogue se prépare</p><p className="mt-1 text-sm text-grey">Les premiers articles apparaîtront ici dès leur publication.</p></div>}
          {top.length > 0 && <section><SectionTitle title={sec!.featured!} href="/catalogue?selection=incontournables" /><div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">{top.map((p) => <ProductCard key={p.id} p={p} compact />)}</div></section>}
          {often.length > 0 && <section><SectionTitle title={sec!.frequent!} href="/catalogue" /><div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">{often.map((p) => <ProductCard key={p.id} p={p} compact />)}</div></section>}
        </div>
        <aside className="flex flex-col">
          <SectionTitle title={sec!.favorites!} href={favorites.total ? "/favoris" : undefined} />
          {favorites.total ? (
            <ul className="panel divide-y divide-line">{favorites.items.map((p) => <li key={p.id}><Link href={`/produits/${p.slug}`} className="flex items-center gap-3 p-3 hover:bg-surface"><img src={mediaUrl(p.image, 160)} alt="" width={60} height={60} className="size-15 rounded-lg bg-surface object-cover" /><span><span className="block leading-snug font-semibold">{p.name}</span><span className="tnum text-sm text-grey">dès {(p.fromCents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })} HT</span></span></Link></li>)}</ul>
          ) : (
            <div className="rounded-xl border border-dashed border-input p-6 text-center"><Heart className="mx-auto size-7 text-orange-deep" strokeWidth={1.6} /><p className="mt-3 font-semibold">Gardez vos articles sous la main</p><p className="mt-1 text-sm text-grey">Touchez le cœur d&apos;un produit pour le retrouver ici.</p></div>
          )}
          {([[MessageSquarePlus, missing!, "/produit-manquant", "Faire une demande"], [CircleHelp, help!, "/aide", "Consulter l'aide"]] as const).map(([I, b, href, cta]) => (
            <div key={href} className="mt-5 rounded-xl bg-surface p-5"><I className="size-6 text-orange-deep" strokeWidth={1.6} /><h2 className="mt-3 text-base font-bold">{b.title}</h2><p className="mt-1 text-sm text-grey">{b.text}</p><Link href={href} className="link mt-3 inline-block text-sm">{cta}</Link></div>
          ))}
        </aside>
      </div>

      <section className="mt-16 bg-leaf-tint">
        <div className="wrap grid items-center gap-8 py-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14 lg:py-0">
          <div className="lg:py-14">
            <h2 className="max-w-lg text-[1.65rem] leading-tight font-bold sm:text-3xl">{rse!.title}</h2><p className="mt-3 max-w-xl text-[1.0313rem] text-grey">{rse!.text}</p>
            {criteria.length > 0 && <p className="mt-6 text-sm font-semibold">Parcourir par critère</p>}
            <ul className="mt-2.5 flex flex-wrap gap-2">{criteria.map((c) => <li key={c.code}><Link href={`/catalogue?critere=${c.code}`} title={c.description ?? undefined} className="inline-flex h-10 items-center rounded-lg border border-leaf-deep/30 bg-white px-3.5 text-sm font-medium text-leaf-deep hover:border-leaf-deep">{c.label}</Link></li>)}</ul>
          </div>
          <img src={mediaUrl(rse!.image, 960)} alt="" width={960} height={540} loading="lazy" className="h-full max-h-96 w-full rounded-xl object-cover lg:rounded-none" />
        </div>
      </section>

      {sec!.showFresh !== "non" && fresh.total > 0 && <section className="wrap mt-16"><SectionTitle title={sec!.fresh!} href="/catalogue?selection=nouveautes" /><div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">{fresh.items.map((p) => <ProductCard key={p.id} p={p} />)}</div></section>}
    </>
  );
}
