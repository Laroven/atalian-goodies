/** Tous les montants sont des entiers en centimes. Aucun calcul en virgule flottante. */
const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const num = new Intl.NumberFormat("fr-FR");

export const formatCents = (cents: number) => eur.format(cents / 100);
export const formatNumber = (n: number) => num.format(n);

/** Pourcentage exprimé en points de base (2000 = 20 %), arrondi au centime supérieur à partir de 0,5. */
export const applyBp = (cents: number, bp: number) => Number((BigInt(cents) * BigInt(bp) + 5000n) / 10000n);

/** « 12,50 » → 1250. Lit la saisie caractère par caractère pour ne jamais passer par un flottant. */
export function parseEuros(input: string): number | null {
  const m = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(input.replace(/[\s  €]/g, ""));
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}
export const centsToInput = (cents: number | null | undefined) =>
  cents == null ? "" : `${Math.trunc(cents / 100)},${String(cents % 100).padStart(2, "0")}`;
