import Link from "next/link";
import { cn } from "cn";
import { STOCKED } from "@/domain/labels";
import { formatCents } from "@/domain/money";
import { mediaUrl } from "@/lib/media";
import type { Card } from "@/server/services/catalog";
import { Badge } from "../kit";
import { FavoriteButton, QuickAdd } from "./card-actions";

export const availability = (p: Pick<Card, "supplyMode" | "available" | "min">) =>
  !STOCKED.includes(p.supplyMode) ? { label: p.supplyMode === "made_to_order" ? "Fabriqué à la demande" : "Sur commande", dot: "bg-cyan-deep", out: false } : p.available < p.min ? { label: "Rupture de stock", dot: "bg-bad", out: true } : p.available < p.min * 5 ? { label: "Stock limité", dot: "bg-sun", out: false } : { label: "En stock", dot: "bg-leaf", out: false };

/** Prix payé à la quantité minimale, puis meilleur palier : jamais un prix réservé aux gros volumes présenté seul. */
export const Price = ({ p, big }: { p: Pick<Card, "unitCents" | "fromCents" | "fromQty" | "min">; big?: boolean }) => (
  <p className="tnum text-sm text-grey"><span className={cn("font-bold text-orange-deep", big ? "text-lg" : "text-base")}>{formatCents(p.unitCents)} HT</span> l&apos;unité{p.min > 1 && ` dès ${p.min}`}{p.fromCents < p.unitCents && p.fromQty > p.min && <span className="block text-[.8125rem]">{formatCents(p.fromCents)} dès {p.fromQty}</span>}</p>
);

/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
export function ProductCard({ p, compact, eager }: { p: Card; compact?: boolean; eager?: boolean }) {
  const a = availability(p);
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-white transition-[border-color,box-shadow] duration-200 hover:border-night/25 hover:shadow-lift">
      <FavoriteButton id={p.id} name={p.name} active={p.favorite} />
      <div className="relative aspect-square overflow-hidden bg-[#F3F4F6]">
        <img src={mediaUrl(p.image, 480)} alt="" width={480} height={480} loading={eager ? "eager" : "lazy"} className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]" />
        {(p.isNew || p.approval) && <div className="absolute bottom-2.5 left-2.5 flex flex-wrap gap-1.5">{p.isNew && <Badge tone="brand">Nouveau</Badge>}{p.approval && <Badge tone="warn">Validation requise</Badge>}</div>}
      </div>
      <div className={cn("flex flex-1 flex-col", compact ? "p-3" : "p-4")}>
        <h3 className={cn("font-sans leading-snug font-semibold tracking-normal", compact && "text-[.9375rem]")}><Link href={`/produits/${p.slug}`} className="outline-none after:absolute after:inset-0 focus-visible:underline">{p.name}</Link></h3>
        {!compact && <p className="mt-1 line-clamp-2 text-sm text-grey">{p.short}</p>}
        <div className="mt-auto pt-3">
          <Price p={p} />
          {!compact && (
            <>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[.8125rem] text-grey"><span className="flex items-center gap-1.5"><span className={cn("size-2 rounded-full", a.dot)} aria-hidden />{a.label}</span><span>Minimum {p.min}</span></p>
              <div className="relative z-10 mt-3.5"><QuickAdd slug={p.slug} name={p.name} variantId={p.firstVariant} min={p.min} total={p.unitCents * p.min} choose={p.variants > 1 || p.approval || a.out} label={a.out ? "Voir l'article" : p.approval ? "Personnaliser" : "Choisir"} /></div>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
export const Grid = ({ items, eager = 0 }: { items: Card[]; eager?: number }) => <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">{items.map((p, i) => <ProductCard key={p.id} p={p} eager={i < eager} />)}</div>;
