const tz = { timeZone: "Europe/Paris" } as const;
const d = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", ...tz });
const s = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", ...tz });
const t = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", ...tz });
type D = Date | string;
export const longDate = (v: D) => d.format(new Date(v));
export const shortDate = (v: D) => s.format(new Date(v));
export const dateTime = (v: D) => t.format(new Date(v));
export const isoDay = (v: Date) => new Intl.DateTimeFormat("sv-SE", tz).format(v);
export const plural = (n: number, one: string, many = one + "s") => `${new Intl.NumberFormat("fr-FR").format(n)} ${n > 1 ? many : one}`;
export const delay = (min: number, max: number) => (min === max ? `${min} jours ouvrés` : `${min} à ${max} jours ouvrés`);
/** Construit une URL de liste en conservant les filtres actifs. */
export function withParams(path: string, current: Record<string, string | string[] | undefined>, patch: Record<string, string | null>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(current)) for (const x of [v ?? []].flat()) if (!(k in patch) && x) q.append(k, x);
  for (const [k, v] of Object.entries(patch)) if (v) q.set(k, v);
  const str = q.toString();
  return str ? `${path}?${str}` : path;
}
export type Search = Promise<Record<string, string | string[] | undefined>>;
export const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 200) ?? "";
export const list = (v: string | string[] | undefined) => [v ?? []].flat().filter(Boolean);
export const uuidOr = (v: string | string[] | undefined) => (/^[0-9a-f-]{36}$/i.test(str(v)) ? str(v) : undefined);
export const dayOr = (v: string | string[] | undefined, fallback?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(str(v)) && !Number.isNaN(Date.parse(str(v))) ? str(v) : fallback);
