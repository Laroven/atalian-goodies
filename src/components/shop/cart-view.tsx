"use client";
/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { Paperclip, Trash2 } from "lucide-react";
import Link from "next/link";
import { cn } from "cn";
import { cartQuantityAction, cartRemoveAction } from "@/app/(boutique)/actions";
import { formatCents } from "@/domain/money";
import { mediaUrl } from "@/lib/media";
import { useAction } from "@/lib/use-action";
import type { CartLine } from "@/server/services/cart";
import { Badge } from "../kit";
import { Stepper } from "./card-actions";

export function CartRow({ l }: { l: CartLine }) {
  const qty = useAction(cartQuantityAction), rm = useAction(cartRemoveAction, { success: `${l.name} retiré du panier.` }), busy = qty.pending || rm.pending;
  return (
    <li className={cn("grid grid-cols-[5.5rem_1fr] gap-4 py-5 transition-opacity sm:grid-cols-[7rem_1fr_auto]", busy && "opacity-60")} aria-busy={busy}>
      <Link href={`/produits/${l.slug}`} tabIndex={-1} aria-hidden><img src={mediaUrl(l.image, 480)} alt="" width={112} height={112} className="aspect-square w-full rounded-lg bg-surface object-cover" /></Link>
      <div className="min-w-0">
        <p className="font-semibold"><Link href={`/produits/${l.slug}`} className="hover:text-orange-deep">{l.name}</Link></p><p className="text-sm text-grey">{l.variantLabel}, réf. {l.sku}</p>
        {l.approval && <Badge tone="warn" className="mt-2">Validation communication requise</Badge>}
        {l.customization && <p className="mt-2 text-sm"><span className="text-grey">Demande : </span>{l.customization.title}{l.fileName && <span className="ml-2 inline-flex items-center gap-1 text-grey"><Paperclip className="size-3.5" />{l.fileName}</span>}</p>}
        {l.error && <p role="alert" className="mt-2 text-sm font-medium text-bad">{l.error}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-3"><Stepper small value={l.quantity} min={l.min} step={l.multiple} label={`Quantité de ${l.name}`} disabled={busy} onChange={(quantity) => qty.run({ id: l.id, quantity })} /><button type="button" disabled={busy} onClick={() => rm.run(l.id)} className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-sm text-grey hover:bg-surface hover:text-bad"><Trash2 className="size-4" />Retirer<span className="sr-only"> {l.name}</span></button></div>
      </div>
      <div className="tnum col-start-2 sm:col-start-auto sm:text-right"><p className="text-lg font-bold">{formatCents(l.lineCents)}</p><p className="text-sm text-grey">{formatCents(l.unitCents)} HT l&apos;unité</p></div>
    </li>
  );
}
