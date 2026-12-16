"use client";
import { Heart, Minus, Plus, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "cn";
import { addToCartAction, favoriteAction } from "@/app/(boutique)/actions";
import { formatCents } from "@/domain/money";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";

export function FavoriteButton({ id, name, active, full }: { id: string; name: string; active: boolean; full?: boolean }) {
  const [on, setOn] = useOptimistic(active), [, start] = useTransition();
  const click = () => start(async () => { setOn(!on); const r = await favoriteAction(id); if (!r.ok) toast.error(r.error); });
  const heart = <Heart className={cn("size-5 transition-colors", on && "fill-orange-deep text-orange-deep")} strokeWidth={1.8} />;
  return full
    ? <Button type="button" variant="outline" size="lg" onClick={click} aria-pressed={on}>{heart}{on ? "Dans vos favoris" : "Ajouter aux favoris"}</Button>
    : <button type="button" onClick={click} aria-pressed={on} aria-label={on ? `Retirer ${name} des favoris` : `Ajouter ${name} aux favoris`} className="absolute top-2 right-2 z-10 grid size-10 place-items-center rounded-full text-night hover:bg-white">{heart}</button>;
}
export function Stepper({ value, onChange, min = 1, step = 1, zero, label, small, disabled }: { value: number; onChange: (n: number) => void; min?: number; step?: number; zero?: boolean; label: string; small?: boolean; disabled?: boolean }) {
  // `zero` : la ligne peut rester vide ; sinon on saute directement à la quantité minimale commandable.
  const first = Math.ceil(min / step) * step, floor = zero ? 0 : min, fit = (n: number) => (zero && n <= 0 ? 0 : Math.max(first, Math.ceil(n / step) * step));
  const b = cn("grid place-items-center text-night hover:bg-surface disabled:text-grey/50", small ? "size-9" : "h-11 w-11");
  return (
    <div className={cn("inline-flex items-stretch overflow-hidden rounded-lg border border-input bg-white focus-within:border-orange-deep", disabled && "opacity-60")}>
      <button type="button" aria-label={`Diminuer ${label}`} className={b} disabled={disabled || value <= floor} onClick={() => { const n = Math.ceil(value / step) * step - step; onChange(n < first ? floor : n); }}><Minus className="size-4" /></button>
      <input key={value} aria-label={label} inputMode="numeric" defaultValue={value} disabled={disabled} className={cn("tnum border-x border-line text-center font-semibold outline-none", small ? "w-14" : "w-18 text-lg")}
        onBlur={(e) => { const n = parseInt(e.target.value, 10); const v = Number.isFinite(n) ? fit(n) : zero ? 0 : value; e.target.value = String(v); if (v !== value) onChange(v); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />
      <button type="button" aria-label={`Augmenter ${label}`} className={b} disabled={disabled} onClick={() => onChange(fit(Math.floor(value / step) * step + step))}><Plus className="size-4" /></button>
    </div>
  );
}
/** Ajout direct quand aucun choix n'est nécessaire ; sinon renvoi vers la fiche. */
export function QuickAdd({ slug, name, variantId, min, total, choose, label }: { slug: string; name: string; variantId: string | null; min: number; total: number; choose: boolean; label?: string }) {
  const add = useAction(addToCartAction, { success: `${name} ajouté au panier.` });
  if (choose || !variantId) return <Link href={`/produits/${slug}`} className={buttonVariants({ variant: "outline", size: "sm", className: "w-full" })}>{label ?? "Choisir"}<span className="sr-only"> {name}</span></Link>;
  return <Button variant="outline" size="sm" className="w-full" disabled={add.pending} onClick={() => add.run({ variantId, quantity: min })}><ShoppingCart className="size-4" />{add.pending ? "Ajout…" : <span>Ajouter {min}<span className="hidden font-medium sm:inline"> ({formatCents(total)})</span></span>}<span className="sr-only"> {name} au panier</span></Button>;
}
