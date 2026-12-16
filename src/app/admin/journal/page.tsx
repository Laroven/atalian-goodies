import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Pagination } from "@/components/kit";
import { Button, buttonVariants } from "@/components/ui/button";
import { ACTION_LABEL, ENTITY_LABEL } from "@/domain/audit-labels";
import { dateTime, dayOr, plural, str, withParams } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listLogs } from "@/server/services/journal";
export const metadata: Metadata = { title: "Journal d'activité" };
export default async function Page({ searchParams }: PageProps<"/admin/journal">) {
  const s = await requireUser("audit.view"), q = await searchParams, f = { q: str(q.q), entity: str(q.objet), from: dayOr(q.du), to: dayOr(q.au) }, r = await listLogs(s, { ...f, page: Number(str(q.page)) || 1 });
  return (
    <><PageHeader title="Journal d'activité" intro={`${plural(r.total, "entrée")}. Le journal ne peut être ni modifié ni effacé depuis l'application.`} />
      <form className="panel mb-4 flex flex-wrap items-center gap-2.5 p-3"><input name="q" defaultValue={f.q} placeholder="Auteur, numéro, référence" aria-label="Rechercher" className="field h-10 w-full text-sm sm:w-64" /><select name="objet" defaultValue={f.entity} aria-label="Objet" className="field h-10 w-auto text-sm"><option value="">Tous les objets</option>{r.entities.map((e) => <option key={e} value={e}>{ENTITY_LABEL[e] ?? e}</option>)}</select><label className="flex items-center gap-2 text-sm">Du<input type="date" name="du" defaultValue={f.from} className="field h-10 w-auto text-sm" /></label><label className="flex items-center gap-2 text-sm">au<input type="date" name="au" defaultValue={f.to} className="field h-10 w-auto text-sm" /></label><Button type="submit" variant="dark" size="sm" className="h-10"><Search />Filtrer</Button>{Object.values(f).some(Boolean) && <Link href="/admin/journal" className={buttonVariants({ variant: "ghost", size: "sm", className: "h-10" })}>Effacer</Link>}</form>
      <div className="panel overflow-x-auto" role="region" aria-label="Journal" tabIndex={0}><table className="w-full text-[.9375rem]"><thead className="bg-surface/70"><tr>{["Date", "Auteur", "Action", "Objet", "Détail"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody className="divide-y divide-line">{r.rows.map((l) => { const entries = Object.entries(l.data), flat = entries.filter(([, v]) => v != null && typeof v !== "object" && v !== ""), deep = entries.some(([, v]) => v && typeof v === "object"); return <tr key={l.id}><td className="td tnum whitespace-nowrap">{dateTime(l.at)}</td><td className="td whitespace-nowrap">{l.actor}</td><td className="td font-medium">{ACTION_LABEL[l.action] ?? l.action}</td><td className="td whitespace-nowrap">{ENTITY_LABEL[l.entity] ?? l.entity}</td><td className="td max-w-xl text-sm text-grey">{flat.slice(0, 4).map(([k, v]) => `${k.replaceAll("_", " ")} : ${k.startsWith("total") ? (Number(v) / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2 }) + " €" : String(v).slice(0, 80)}`).join(", ")}{(deep || flat.length > 4) && <details className="mt-1"><summary className="link w-fit">Données complètes</summary><pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-surface p-3 text-xs whitespace-pre-wrap">{JSON.stringify(l.data, null, 2)}</pre></details>}</td></tr>; })}</tbody></table>{!r.rows.length && <p className="px-6 py-12 text-center text-grey">Aucune entrée ne correspond à ces critères.</p>}</div>
      <Pagination page={r.page} pages={r.pages} href={(p) => withParams("/admin/journal", q, { page: String(p) })} /></>
  );
}
