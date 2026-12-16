"use client";
/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { Expand, ShoppingCart } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "cn";
import { addCustomToCartAction, addToCartAction } from "@/app/(boutique)/actions";
import { STOCKED } from "@/domain/labels";
import { formatCents } from "@/domain/money";
import { quantityError, unitPrice } from "@/domain/pricing";
import { delay } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { useAction } from "@/lib/use-action";
import type { ProductDetail } from "@/server/services/catalog";
import { Notice } from "../kit";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../ui/dialog";
import { FavoriteButton, Stepper } from "./card-actions";
import { CustomFields, readCustom } from "./custom-fields";

export function ProductView({ p, header }: { p: ProductDetail; header: React.ReactNode }) {
  const colors = useMemo(() => [...new Map(p.variantList.filter((v) => v.color).map((v) => [v.color!, v.hex!]))], [p.variantList]);
  const [color, setColor] = useState(p.variantList.find((v) => v.available > 0)?.color ?? p.variantList[0]?.color ?? null);
  const options = p.variantList.filter((v) => v.color === color), sizes = options.filter((v) => v.size);
  const [size, setSize] = useState(options.find((v) => v.available > 0)?.size ?? options[0]?.size ?? null);
  const variant = options.find((v) => v.size === size) ?? options[0] ?? p.variantList[0]!;
  const [qty, setQty] = useState(p.min), [img, setImg] = useState(Math.max(0, p.images.findIndex((i) => i.color === color)));
  const pick = (c: string) => { setColor(c); const i = p.images.findIndex((x) => x.color === c); if (i >= 0) setImg(i); };
  const stocked = STOCKED.includes(p.supplyMode), unit = unitPrice(p.tiers, qty, variant.delta), short = stocked && variant.available < qty, err = quantityError(qty, p.min, p.multiple);
  const done = { success: `${p.name} ajouté au panier.` }, add = useAction(addToCartAction, done), addCustom = useAction(addCustomToCartAction, done), busy = add.pending || addCustom.pending;
  const submit = (e: React.SubmitEvent<HTMLFormElement>) => { e.preventDefault(); const base = { variantId: variant.id, quantity: qty }; if (p.approval) addCustom.run({ ...base, ...readCustom(new FormData(e.currentTarget)) }); else add.run(base); };
  const photo = p.images[img] ?? null, choice = "rounded-lg border px-4 h-11 font-medium transition-colors";
  return (
    <div className="grid gap-8 lg:grid-cols-[1.12fr_1fr] lg:gap-12 xl:gap-16">
      <div className="lg:sticky lg:top-36 lg:self-start">
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:gap-4">
          {p.images.length > 1 && <ul className="flex gap-2.5 overflow-x-auto p-0.5 sm:w-20 sm:shrink-0 sm:flex-col" aria-label="Vues du produit">{p.images.map((x, i) => <li key={x.id}><button type="button" onClick={() => { setImg(i); if (x.color) setColor(x.color); }} aria-label={x.alt} aria-current={i === img} className="block size-18 overflow-hidden rounded-lg border-2 border-transparent bg-surface transition-colors hover:border-input aria-[current=true]:border-orange-deep sm:size-20"><img src={mediaUrl(x.path, 160)} alt="" width={80} height={80} className="size-full object-cover" /></button></li>)}</ul>}
          <Dialog>
            <DialogTrigger className="group relative min-w-0 flex-1 cursor-zoom-in overflow-hidden rounded-2xl bg-[#F3F4F6]" aria-label="Agrandir la photo"><img src={mediaUrl(photo?.path, 960)} alt={photo?.alt ?? p.name} width={960} height={960} fetchPriority="high" className="aspect-square w-full object-cover" /><span className="absolute right-3 bottom-3 grid size-10 place-items-center rounded-lg bg-white shadow-card"><Expand className="size-4" /></span></DialogTrigger>
            <DialogContent className="p-3 sm:max-w-[min(92vw,88vh)]"><DialogTitle className="sr-only">{p.name}</DialogTitle><img src={mediaUrl(photo?.path, 1600)} alt={photo?.alt ?? p.name} className="w-full rounded-lg" /></DialogContent>
          </Dialog>
        </div>
      </div>
      <form onSubmit={submit}>
        {header}
        <div className="mt-6 space-y-5">
          {colors.length > 0 && <fieldset><legend className="mb-2.5 text-sm"><span className="font-semibold">Couleur</span> <span className="text-grey">{color}</span></legend><div className="flex flex-wrap gap-3">{colors.map(([name, hex]) => <button key={name} type="button" onClick={() => pick(name)} aria-pressed={name === color} aria-label={name} title={name} className="size-10 rounded-full border border-night/20 ring-offset-2 transition-shadow aria-pressed:ring-2 aria-pressed:ring-orange-deep" style={{ backgroundColor: hex }} />)}</div></fieldset>}
          {sizes.length > 0 && <fieldset><legend className="mb-2.5 text-sm font-semibold">Taille</legend><div className="flex flex-wrap gap-2">{sizes.map((v) => <button key={v.id} type="button" onClick={() => setSize(v.size)} aria-pressed={v.size === variant.size} className={cn(choice, "min-w-13", v.size === variant.size ? "border-orange-deep bg-orange-tint text-orange-deep" : "border-input hover:border-night/50", stocked && !v.available && "text-grey line-through")}>{v.size}</button>)}</div></fieldset>}
          {p.tiers.length > 1 && (
            <div className="overflow-x-auto"><table className="tnum w-full text-sm"><caption className="mb-2 text-left font-semibold">Tarif dégressif, prix unitaire HT</caption>
              <tbody className="border-y border-line"><tr className="border-b border-line">{p.tiers.map((t) => <th key={t.minQty} scope="col" className="px-2 py-2 text-left font-normal text-grey">dès {t.minQty}</th>)}</tr>
                <tr>{p.tiers.map((t, i) => { const on = unit === t.unitCents + variant.delta && qty >= t.minQty && (i === p.tiers.length - 1 || qty < p.tiers[i + 1]!.minQty); return <td key={t.minQty} className={cn("p-0", on && "bg-orange-tint")}><button type="button" onClick={() => setQty(t.minQty)} aria-label={`Choisir ${t.minQty} unités à ${formatCents(t.unitCents + variant.delta)}`} className={cn("w-full px-2 py-2.5 text-left font-semibold hover:text-orange-deep", on && "text-orange-deep")}>{formatCents(t.unitCents + variant.delta)}</button></td>; })}</tr></tbody></table></div>
          )}
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div><p className="mb-2 text-sm font-semibold">Quantité</p><Stepper value={qty} onChange={setQty} min={p.min} step={p.multiple} label="Quantité" /><p className="mt-2 text-[.8125rem] text-grey">Minimum {p.min}{p.multiple > 1 && `, par ${p.multiple}`}</p></div>
            <div className="text-right" aria-live="polite"><p className="tnum text-sm text-grey">{formatCents(unit)} HT l&apos;unité</p><p className="tnum font-heading text-3xl leading-tight font-bold">{formatCents(unit * qty)} <span className="text-base font-semibold">HT</span></p></div>
          </div>
          <p className="flex items-center gap-2.5 font-medium"><span aria-hidden className={cn("size-2.5 rounded-full", !stocked ? "bg-cyan-deep" : short ? "bg-bad" : "bg-leaf")} />{!stocked ? `Fabriqué ou approvisionné à la commande, ${delay(p.leadMin, p.leadMax)} estimés` : short ? (variant.available ? `Stock insuffisant : ${variant.available} disponibles` : "Rupture de stock") : `En stock, préparation estimée ${delay(p.leadMin, p.leadMax)}`}</p>
          {p.approval && <div className="rounded-xl border border-line p-5"><h2 className="text-lg font-bold">Votre personnalisation</h2><p className="mt-1 mb-5 text-sm text-grey">Ces éléments sont transmis au service communication, qui valide le visuel avant impression.</p><CustomFields errors={addCustom.fields} /></div>}
          {addCustom.error && <Notice tone="bad">{addCustom.error}</Notice>}
          <div className="grid gap-3 sm:grid-cols-2"><Button type="submit" size="lg" disabled={busy || short || !!err}><ShoppingCart />{busy ? "Ajout…" : "Ajouter au panier"}</Button><FavoriteButton id={p.id} name={p.name} active={p.favorite} full /></div>
        </div>
      </form>
    </div>
  );
}
