import { applyBp } from "./money.ts";

export type Tier = { minQty: number; unitCents: number };

/** Palier applicable : le plus haut dont la quantité minimale est atteinte, sinon le premier. */
export function unitPrice(tiers: Tier[], quantity: number, deltaCents = 0): number {
  if (!tiers.length) throw new Error("Produit sans tarif");
  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty);
  const tier = sorted.findLast((t) => quantity >= t.minQty) ?? sorted[0]!;
  return Math.max(0, tier.unitCents + deltaCents);
}

export function quantityError(quantity: number, min: number, multiple: number): string | null {
  if (!Number.isInteger(quantity) || quantity < 1) return "Quantité invalide.";
  if (quantity < min) return `Quantité minimale : ${min}.`;
  if (quantity % multiple !== 0) return `Commande par multiple de ${multiple}.`;
  return null;
}

export function shippingFee(method: { feeCents: number; freeFromCents: number | null }, subtotal: number) {
  return method.freeFromCents !== null && subtotal >= method.freeFromCents ? 0 : method.feeCents;
}

export function orderTotals(lines: { unitCents: number; quantity: number }[], shippingCents: number, vatBp: number, discountCents = 0) {
  const subtotal = lines.reduce((s, l) => s + l.unitCents * l.quantity, 0);
  const discount = Math.min(discountCents, subtotal);
  const net = subtotal - discount + shippingCents;
  const vat = applyBp(net, vatBp);
  return { subtotal, discount, shipping: shippingCents, net, vat, total: net + vat };
}

/**
 * Montant restant dû : les lignes refusées ou annulées sortent du calcul, les prix figés à la commande ne changent pas.
 * `active` est la somme des lignes maintenues, ou `null` si aucune ne l'est (rien n'est dû, livraison comprise).
 */
export function amountDue(o: { active: number | null; discount: number; shipping: number; vatBp: number }) {
  if (o.active === null) return { net: 0, vat: 0, total: 0, shipping: 0 };
  const net = Math.max(0, o.active - o.discount) + o.shipping, vat = applyBp(net, o.vatBp);
  return { net, vat, total: net + vat, shipping: o.shipping };
}
