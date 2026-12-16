import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import { ContentForm } from "@/components/admin/content-form";
import { PageHeader } from "@/components/kit";
import { CONTENT } from "@/domain/content";
import { requireUser } from "@/server/auth/session";
import { loadContent } from "@/server/services/settings";
export const metadata: Metadata = { title: "Contenus du site" };
export default async function Page() {
  const s = await requireUser("content.manage"), values = await loadContent(s, ...CONTENT.map((b) => b.key));
  return <><PageHeader title="Contenus du site" intro="Textes et visuels de la boutique. Une modification est visible dès sa publication." /><div className="max-w-4xl space-y-3">{CONTENT.map((b, i) => <details key={b.key} open={i === 0} className="panel group"><summary className="flex list-none items-center gap-4 p-5 [&::-webkit-details-marker]:hidden"><span className="flex-1"><strong className="block font-heading font-bold">{b.title}</strong><span className="text-sm text-grey">{b.where}</span></span><ChevronDown className="size-5 text-grey transition-transform group-open:rotate-180" /></summary><div className="border-t border-line p-5"><ContentForm block={b} values={values[i]!} /></div></details>)}</div></>;
}
