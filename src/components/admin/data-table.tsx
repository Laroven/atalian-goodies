"use client";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { cn } from "cn";
import { Button } from "../ui/button";

export type Col = { label: string; right?: boolean; sort?: boolean; hide?: boolean; className?: string };
export type Row = { id: string; cells: ReactNode[]; sort?: (string | number | null)[]; search?: string; tags?: Record<string, string | string[]>; muted?: boolean };
type Filter = { key: string; label: string; options: [string, string][] };
const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Tableau du back-office : recherche, filtres, tri et pagination sur des données déjà limitées aux droits de l'utilisateur. */
export function DataTable({ cols, rows, filters = [], empty, size = 25, placeholder = "Rechercher", initial = {}, caption }: { cols: Col[]; rows: Row[]; filters?: Filter[]; empty: string; size?: number; placeholder?: string; initial?: Record<string, string>; caption: string }) {
  const [q, setQ] = useState(""), [f, setF] = useState<Record<string, string>>(initial), [page, setPage] = useState(1), [by, setBy] = useState<{ i: number; desc: boolean } | null>(null);
  const shown = useMemo(() => {
    const terms = norm(q).split(/\s+/).filter(Boolean), out = rows.filter((r) => terms.every((t) => norm(r.search ?? "").includes(t)) && Object.entries(f).every(([k, v]) => !v || [r.tags?.[k]].flat().includes(v)));
    return by ? [...out].sort((a, b) => { const x = a.sort?.[by.i] ?? "", y = b.sort?.[by.i] ?? ""; return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "fr", { numeric: true })) * (by.desc ? -1 : 1); }) : out;
  }, [q, f, rows, by]);
  const pages = Math.max(1, Math.ceil(shown.length / size)), p = Math.min(page, pages), searchable = rows.length > 8 || filters.length > 0;
  return (
    <div className="panel overflow-hidden">
      {searchable && <div className="flex flex-wrap items-center gap-2.5 border-b border-line p-3"><div className="relative min-w-52 flex-1 sm:max-w-xs"><Search className="pointer-events-none absolute top-3 left-3 size-4 text-grey" /><input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={placeholder} aria-label={placeholder} className="field h-10 pl-9 text-sm" /></div>
        {filters.map((x) => <select key={x.key} aria-label={x.label} value={f[x.key] ?? ""} onChange={(e) => { setF({ ...f, [x.key]: e.target.value }); setPage(1); }} className="field h-10 w-auto max-w-56 text-sm"><option value="">{x.label}</option>{x.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}<p role="status" className="ml-auto px-1 text-sm text-grey">{shown.length} ligne{shown.length > 1 ? "s" : ""}</p></div>}
      <div className="overflow-x-auto" role="region" aria-label={caption} tabIndex={0}>
        <table className="w-full text-[.9375rem]"><caption className="sr-only">{caption}</caption>
          <thead className="bg-surface/70"><tr>{cols.map((c, i) => <th key={i} scope="col" aria-sort={by?.i === i ? (by.desc ? "descending" : "ascending") : undefined} className={cn("th", c.right && "text-right")}>{c.sort ? <button type="button" onClick={() => setBy({ i, desc: by?.i === i ? !by.desc : false })} className={cn("inline-flex items-center gap-1 hover:text-night", c.right && "flex-row-reverse")}>{c.label}{by?.i === i && (by.desc ? <ArrowDown className="size-3.5" /> : <ArrowUp className="size-3.5" />)}</button> : c.hide ? <span className="sr-only">{c.label}</span> : c.label}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{shown.slice((p - 1) * size, p * size).map((r) => <tr key={r.id} className={cn("hover:bg-surface/60", r.muted && "text-grey")}>{r.cells.map((c, i) => <td key={i} className={cn("td", cols[i]?.right && "tnum text-right", cols[i]?.className)}>{c}</td>)}</tr>)}</tbody></table>
        {!shown.length && <p className="px-6 py-12 text-center text-grey">{rows.length ? "Aucune ligne ne correspond à votre recherche." : empty}</p>}
      </div>
      {pages > 1 && <div className="flex items-center justify-end gap-2 border-t border-line p-2.5 text-sm"><span className="mr-2 text-grey">Page {p} sur {pages}</span><Button variant="outline" size="icon-sm" aria-label="Page précédente" disabled={p <= 1} onClick={() => setPage(p - 1)}><ChevronLeft /></Button><Button variant="outline" size="icon-sm" aria-label="Page suivante" disabled={p >= pages} onClick={() => setPage(p + 1)}><ChevronRight /></Button></div>}
    </div>
  );
}
