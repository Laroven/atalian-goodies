"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCents } from "@/domain/money";
import { plural, shortDate } from "@/lib/format";
export type Point = { at: string; orders: number; spend: number };
const names = { day: "Jour", week: "Semaine du", month: "Mois" } as const;
export function SpendChart({ data, unit, height = 260 }: { data: Point[]; unit: "day" | "week" | "month"; height?: number }) {
  const tick = (v: string) => new Intl.DateTimeFormat("fr-FR", unit === "month" ? { month: "short", year: "2-digit", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(v));
  const full = (v: string) => (unit === "month" ? new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(v)) : unit === "week" ? `Semaine du ${shortDate(v)}` : shortDate(v));
  return (
    <figure><div style={{ height }} aria-hidden><ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height }}><BarChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barCategoryGap="28%">
      <CartesianGrid vertical={false} stroke="var(--atl-line)" /><XAxis dataKey="at" tickFormatter={tick} tickLine={false} axisLine={{ stroke: "#C3CBD1" }} tick={{ fill: "var(--atl-grey)", fontSize: 12 }} minTickGap={24} /><YAxis width={68} tickFormatter={(v: number) => `${Math.round(v / 100).toLocaleString("fr-FR")} €`} tickLine={false} axisLine={false} tick={{ fill: "var(--atl-grey)", fontSize: 12 }} />
      <Tooltip cursor={{ fill: "var(--atl-surface)" }} content={({ active, payload }) => { const p = payload?.[0]?.payload as Point | undefined; return active && p ? <div className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-lift"><p className="text-grey">{full(p.at)}</p><p className="tnum mt-0.5 font-semibold">{formatCents(p.spend)} HT</p><p className="text-grey">{plural(p.orders, "commande")}</p></div> : null; }} />
      <Bar dataKey="spend" fill="var(--atl-orange-deep)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} /></BarChart></ResponsiveContainer></div>
      <details className="mt-3 text-sm"><summary className="link w-fit">Voir les valeurs</summary><div className="mt-3 max-h-72 overflow-y-auto"><table className="tnum w-full"><thead><tr className="text-left text-grey"><th className="py-1 font-medium">{names[unit]}</th><th className="py-1 text-right font-medium">Commandes</th><th className="py-1 text-right font-medium">Dépense HT</th></tr></thead><tbody className="divide-y divide-line">{data.map((p) => <tr key={p.at}><td className="py-1">{unit === "month" ? full(p.at) : shortDate(p.at)}</td><td className="py-1 text-right">{p.orders}</td><td className="py-1 text-right">{formatCents(p.spend)}</td></tr>)}</tbody></table></div></details></figure>
  );
}
