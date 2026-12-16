import type { Metadata } from "next";
import { Crumbs, PageHeader } from "@/components/kit";
import { MyRequests } from "@/components/shop/my-requests";
import { RequestForm } from "@/components/shop/request-form";
import { str } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { loadContent } from "@/server/services/settings";
export const metadata: Metadata = { title: "Un produit manque ?" };
export default async function Page({ searchParams }: PageProps<"/produit-manquant">) {
  const s = await requireUser("requests.create"), [c] = await loadContent(s, "home.missing"), q = await searchParams;
  return (
    <div className="wrap pt-6"><Crumbs items={[["Accueil", "/"], ["Un produit manque ?"]]} /><PageHeader title={c!.title!} intro={c!.text} />
      <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-12"><RequestForm kind="missing_product" initialTitle={str(q.titre).slice(0, 120)} /><MyRequests s={s} kind="missing_product" /></div></div>
  );
}
