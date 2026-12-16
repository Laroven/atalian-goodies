import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, Notice, PageHeader } from "@/components/kit";
import { MyRequests } from "@/components/shop/my-requests";
import { RequestForm } from "@/components/shop/request-form";
import { requireUser } from "@/server/auth/session";
import { listProducts } from "@/server/services/catalog";
export const metadata: Metadata = { title: "Demande de personnalisation" };
export default async function Page() {
  const s = await requireUser("requests.create"), all = await listProducts(s, { sort: "nom", limit: 200 });
  return (
    <div className="wrap pt-6"><Crumbs items={[["Accueil", "/"], ["Demande de personnalisation"]]} /><PageHeader title="Demande de personnalisation" intro="Un événement, un format ou un message particulier : décrivez-le, Fanystyle revient vers vous avec une proposition." />
      <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-12"><RequestForm kind="customization" products={all.items.map((p) => ({ id: p.id, name: p.name }))} /><div className="space-y-8"><Notice>Pour un kakémono du catalogue, personnalisez-le directement depuis <Link href="/supports-de-communication" className="font-semibold underline">sa fiche</Link> : la demande part aussitôt en validation.</Notice><MyRequests s={s} kind="customization" /></div></div></div>
  );
}
