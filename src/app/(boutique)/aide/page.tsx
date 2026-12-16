import { ClipboardList, Mail, MessageSquarePlus, Phone, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, PageHeader } from "@/components/kit";
import { requireUser } from "@/server/auth/session";
import { withUser } from "@/server/db";
import { getSetting, loadContent } from "@/server/services/settings";
export const metadata: Metadata = { title: "Aide et contact" };
export default async function Page() {
  const s = await requireUser(), [[faq], support] = await Promise.all([loadContent(s, "help.faq"), withUser(s, (tx) => getSetting(tx, s.orgId, "support"))]);
  return (
    <div className="wrap pt-6"><Crumbs items={[["Accueil", "/"], ["Aide et contact"]]} /><PageHeader title="Aide et contact" />
      <div className="grid items-start gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-14">
        <section><h2 className="mb-2 text-lg font-bold">Questions fréquentes</h2><div className="divide-y divide-line border-y border-line">{[1, 2, 3, 4].filter((i) => faq![`q${i}`]).map((i) => <details key={i} className="group"><summary className="flex list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">{faq![`q${i}`]}<Plus className="size-5 shrink-0 text-orange-deep transition-transform group-open:rotate-45" /></summary><p className="max-w-prose pb-5 text-grey">{faq![`a${i}`]}</p></details>)}</div></section>
        <aside className="space-y-4"><div className="rounded-2xl bg-night p-6 text-white"><h2 className="text-lg font-bold">Contacter Fanystyle</h2><p className="mt-1 text-white/80">Indiquez votre numéro de commande pour une réponse plus rapide.</p><p className="mt-4 flex items-center gap-3 break-all"><Mail className="size-5 shrink-0 text-orange" /><a href={`mailto:${support.email}`} className="underline underline-offset-4">{support.email}</a></p>{support.phone && <p className="mt-2 flex items-center gap-3"><Phone className="size-5 shrink-0 text-orange" />{support.phone}</p>}{support.hours && <p className="mt-2 text-sm text-white/80">{support.hours}</p>}</div>
          {([["/commandes", "Suivre une commande", ClipboardList], ["/produit-manquant", "Demander un produit absent du catalogue", MessageSquarePlus]] as const).map(([h, l, I]) => <Link key={h} href={h} className="panel flex items-center gap-4 p-4 font-semibold hover:border-night/30"><I className="size-5 text-orange-deep" />{l}</Link>)}</aside>
      </div></div>
  );
}
