import { SearchX } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cn } from "cn";
import { parseEuros } from "@/domain/money";
import { list, str, withParams } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listCategories, listCriteria, listProducts } from "@/server/services/catalog";
import { Crumbs, Empty, PageHeader, Pagination } from "../kit";
import { buttonVariants } from "../ui/button";
import { Filters } from "./filters";
import { Grid } from "./product-card";

type Params = Record<string, string | string[] | undefined>;
export async function CatalogView({ params, category }: { params: Params; category?: string }) {
  const s = await requireUser("catalog.view"), q = str(params.q).trim(), sel = str(params.selection), path = category ? `/catalogue/${category}` : "/catalogue";
  const [cats, criteria, r] = await Promise.all([listCategories(s), listCriteria(s), listProducts(s, { q, category, criteria: list(params.critere), min: parseEuros(str(params.min)) ?? undefined, max: parseEuros(str(params.max)) ?? undefined, stock: !!params.dispo, sort: str(params.tri), page: Number(str(params.page)) || 1, featured: sel === "incontournables", fresh: sel === "nouveautes" })]);
  const cat = cats.find((c) => c.slug === category), parent = cat?.parent ? cats.find((c) => c.slug === cat.parent) : undefined;
  if (category && !cat) notFound();
  const title = q ? `Résultats pour « ${q} »` : sel === "incontournables" ? "Les incontournables" : sel === "nouveautes" ? "Les nouveautés" : (cat?.name ?? "Catalogue");
  const group = cat ? (parent ?? cat) : null, siblings = group ? cats.filter((c) => c.parent === group.slug) : [];
  const chip = (href: string, label: string, on: boolean) => <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn("inline-flex h-10 shrink-0 items-center rounded-lg border px-3.5 text-sm font-medium", on ? "border-night bg-night text-white" : "border-line hover:border-night/40")}>{label}</Link>;
  return (
    <div className="wrap pt-6">
      <Crumbs items={[["Accueil", "/"], ...(cat || q || sel ? [["Catalogue", "/catalogue"] as [string, string]] : []), ...(parent ? [[parent.name, `/catalogue/${parent.slug}`] as [string, string]] : []), [title]]} />
      <PageHeader title={title} intro={q ? undefined : (cat?.description ?? "Tous les articles disposent d'un dossier RSE vérifié avant publication.")} />
      {!q && <nav aria-label="Catégories" className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">{chip("/catalogue", "Tout", !cat && !sel)}{cats.filter((c) => !c.parent && c.n > 0).map((c) => chip(`/catalogue/${c.slug}`, c.name, group?.slug === c.slug))}</nav>}
      {siblings.length > 0 && <nav aria-label="Sous-catégories" className="-mt-4 mb-8 flex flex-wrap gap-x-5 text-sm">{[{ slug: group!.slug, name: "Tout voir" }, ...siblings].map((c) => <Link key={c.slug} href={`/catalogue/${c.slug}`} aria-current={c.slug === category ? "page" : undefined} className="border-b-2 border-transparent py-1.5 text-grey hover:text-night aria-[current]:border-orange aria-[current]:font-semibold aria-[current]:text-night">{c.name}</Link>)}</nav>}
      <div className="grid gap-5 lg:grid-cols-[14.5rem_1fr] lg:items-start lg:gap-x-10">
        <Filters criteria={criteria} total={r.total} />
        <div className="order-3 lg:col-start-2">
          {r.items.length ? <><Grid items={r.items} eager={4} /><Pagination page={r.page} pages={r.pages} href={(p) => withParams(path, params, { page: p > 1 ? String(p) : null })} /></>
            : <Empty icon={SearchX} title={q ? "Aucun article ne correspond" : "Aucun article avec ces filtres"} action={<><Link href="/produit-manquant" className={buttonVariants()}>Demander ce produit</Link><Link href={q ? "/catalogue" : path} className={buttonVariants({ variant: "outline" })}>{q ? "Parcourir le catalogue" : "Effacer les filtres"}</Link></>}>{q ? "Votre recherche a été transmise à l'équipe qui gère le catalogue. Vous pouvez aussi décrire votre besoin." : "Élargissez votre sélection ou décrivez votre besoin."}</Empty>}
        </div>
      </div>
    </div>
  );
}
