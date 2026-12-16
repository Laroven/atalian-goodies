import { ArrowDownRight, ArrowUpRight, Download } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "../ui/button";
export const Stat = ({ label, value, href, delta, note }: { label: string; value: string; href?: string; delta?: number | null; note?: string }) => {
  const body = <><p className="text-sm text-grey">{label}</p><p className="tnum mt-1.5 font-heading text-[1.7rem] leading-tight font-bold">{value}</p>{delta != null ? <p className="mt-1.5 flex items-center gap-1 text-sm text-grey">{Math.round(delta) === 0 ? null : delta > 0 ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}{Math.round(delta) > 0 ? "+" : ""}{(Math.round(delta) || 0).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} % vs période précédente</p> : note && <p className="mt-1.5 text-sm text-grey">{note}</p>}</>;
  return href ? <Link href={href} className="panel block p-5 transition-colors hover:border-night/30">{body}</Link> : <div className="panel p-5">{body}</div>;
};
/** Exports réservés aux personnes autorisées ; la route revérifie le droit. */
export const ExportLinks = ({ type, params = {} }: { type: string; params?: Record<string, string | undefined> }) => {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1])).toString();
  return <>{(["csv", "xlsx"] as const).map((f) => <a key={f} href={`/api/exports/${type}?format=${f}${q ? `&${q}` : ""}`} download className={buttonVariants({ variant: "outline", size: "sm" })}><Download />{f === "csv" ? "CSV" : "Excel"}</a>)}</>;
};
/** Classement en barres : un vrai tableau, lisible sans la couleur ni la longueur des barres. */
export const Ranking = ({ rows, unit, empty = "Aucune donnée sur la période." }: { rows: { label: string; value: number; text: string; note: string }[]; unit: string; empty?: string }) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-grey">{empty}</p>;
  return <table className="tnum w-full text-[.9375rem]"><thead className="sr-only"><tr><th>{unit}</th><th>Détail</th><th>Dépense HT</th></tr></thead><tbody>{rows.map((r) => <tr key={r.label} title={`${r.label} : ${r.text}, ${r.note}`} className="group"><td className="py-1.5" colSpan={1}><span className="flex items-baseline justify-between gap-4"><span className="line-clamp-1">{r.label}</span></span><span aria-hidden className="mt-1 block h-2"><span className="block h-full rounded-r bg-orange-deep group-hover:bg-orange" style={{ width: `${Math.max(0.5, (r.value / max) * 100)}%` }} /></span></td><td className="hidden w-32 py-1.5 pl-4 text-right text-sm whitespace-nowrap text-grey sm:table-cell">{r.note}</td><td className="w-28 py-1.5 pl-4 text-right font-semibold whitespace-nowrap">{r.text}</td></tr>)}</tbody></table>;
};
