import { Heart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, Empty, PageHeader, Pagination } from "@/components/kit";
import { Grid } from "@/components/shop/product-card";
import { buttonVariants } from "@/components/ui/button";
import { plural, str, withParams } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listProducts } from "@/server/services/catalog";
export const metadata: Metadata = { title: "Mes favoris" };
export default async function Page({ searchParams }: PageProps<"/favoris">) {
  const s = await requireUser("catalog.view"), q = await searchParams, r = await listProducts(s, { favorites: true, page: Number(str(q.page)) || 1 });
  return (
    <div className="wrap pt-6">
      <Crumbs items={[["Accueil", "/"], ["Mes favoris"]]} /><PageHeader title="Mes favoris" intro={r.total ? `${plural(r.total, "article")} à retrouver rapidement.` : undefined} />
      {r.items.length ? <><Grid items={r.items} eager={4} /><Pagination page={r.page} pages={r.pages} href={(p) => withParams("/favoris", q, { page: String(p) })} /></>
        : <Empty icon={Heart} title="Aucun favori pour l'instant" action={<Link href="/catalogue" className={buttonVariants()}>Parcourir le catalogue</Link>}>Touchez le cœur d&apos;un article pour le retrouver ici.</Empty>}
    </div>
  );
}
