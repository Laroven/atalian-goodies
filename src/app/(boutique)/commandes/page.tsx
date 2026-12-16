/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { PackageOpen, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Crumbs, Empty, PageHeader, Pagination, StatusBadge } from "@/components/kit";
import { Reorder } from "@/components/order/owner-actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatCents } from "@/domain/money";
import { ALL_STATUSES, STATUS } from "@/domain/order-state";
import { longDate, plural, str, withParams } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { requireUser } from "@/server/auth/session";
import { listOrders } from "@/server/services/orders";
export const metadata: Metadata = { title: "Mes commandes" };
export default async function Page({ searchParams }: PageProps<"/commandes">) {
  const s = await requireUser("orders.view_own"), q = await searchParams, r = await listOrders(s, { mine: true, q: str(q.q), status: str(q.statut), page: Number(str(q.page)) || 1, limit: 10 }), filtered = !!(str(q.q) || str(q.statut));
  return (
    <div className="wrap pt-6"><Crumbs items={[["Accueil", "/"], ["Mes commandes"]]} /><PageHeader title="Mes commandes" intro={plural(r.total, "commande")} />
      <form className="mb-6 flex flex-wrap gap-3"><input name="q" defaultValue={str(q.q)} placeholder="Numéro, article, référence" aria-label="Rechercher une commande" className="field sm:max-w-xs" /><select name="statut" defaultValue={str(q.statut)} aria-label="Statut" className="field sm:w-64"><option value="">Tous les statuts</option>{ALL_STATUSES.map((x) => <option key={x} value={x}>{STATUS[x].label}</option>)}</select><Button type="submit" variant="outline"><Search />Filtrer</Button></form>
      {r.rows.length ? <ul className="space-y-4">{r.rows.map((o) => (
        <li key={o.id} className="panel relative grid gap-x-5 gap-y-3 p-4 transition-colors hover:border-night/30 sm:grid-cols-[5rem_1fr_auto] sm:p-5">
          <img src={mediaUrl(o.firstImage, 160)} alt="" width={80} height={80} className="hidden size-20 rounded-lg bg-surface object-cover sm:block" />
          <div className="min-w-0"><p className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><Link href={`/commandes/${o.number}`} className="font-heading font-bold after:absolute after:inset-0">{o.number}</Link><StatusBadge status={o.status} />{o.refused > 0 && o.status !== "rejected" && <Badge tone="bad">{plural(o.refused, "article refusé", "articles refusés")}</Badge>}</p><p className="mt-1.5 truncate">{o.summary}</p><p className="mt-0.5 text-sm text-grey">{longDate(o.placedAt)}, {plural(o.units, "unité")}</p></div>
          <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end"><p className="tnum text-lg font-bold">{formatCents(o.netCents)} <span className="text-sm font-semibold">HT</span></p><div className="relative z-10"><Reorder number={o.number} small /></div></div>
        </li>))}</ul> : <Empty icon={PackageOpen} title={filtered ? "Aucune commande ne correspond" : "Aucune commande pour l'instant"} action={<Link href={filtered ? "/commandes" : "/catalogue"} className={buttonVariants({ variant: filtered ? "outline" : "default" })}>{filtered ? "Effacer les filtres" : "Parcourir le catalogue"}</Link>} />}
      <Pagination page={r.page} pages={r.pages} href={(p) => withParams("/commandes", q, { page: String(p) })} /></div>
  );
}
