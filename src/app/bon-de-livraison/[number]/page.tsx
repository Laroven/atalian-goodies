import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/kit";
import { PrintButton } from "@/components/order/print-button";
import { longDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { getOrder } from "@/server/services/orders";
export const metadata: Metadata = { title: "Bon de livraison" };
/** Document imprimable : quantités uniquement, sans prix. L'accès suit les droits sur la commande. */
export default async function Page({ params }: PageProps<"/bon-de-livraison/[number]">) {
  const s = await requireUser(), o = await getOrder(s, (await params).number);
  if (!o || !o.shipments.length) notFound();
  const a = o.shipTo;
  return (
    <main className="mx-auto max-w-[52rem] px-6 py-8 print:max-w-none print:p-0"><div className="mb-6 flex justify-end"><PrintButton /></div>
      {o.shipments.map((sh) => <section key={sh.id} className="mb-10 border border-line bg-white p-8 last:mb-0 print:break-after-page print:border-0 print:p-0"><header className="flex items-start justify-between gap-6 border-b border-line pb-6"><Logo className="h-14" /><div className="text-right"><h1 className="text-xl font-bold">Bon de livraison</h1><p className="mt-1 font-semibold">{sh.number}</p><p className="text-grey">{longDate(sh.shippedAt)}</p></div></header>
        <dl className="grid grid-cols-2 gap-8 py-6"><div><dt className="text-sm text-grey">Livré à</dt><dd className="mt-1 leading-relaxed"><strong className="font-semibold">{a.recipient ?? a.name ?? o.requester}</strong><br />{a.label && <>{a.label}<br /></>}{a.line1}<br />{a.line2 && <>{a.line2}<br /></>}{a.postalCode} {a.city}</dd></div><div className="space-y-2"><div><dt className="text-sm text-grey">Commande</dt><dd className="font-medium">{o.number} du {longDate(o.placedAt)}</dd></div>{o.internalRef && <div><dt className="text-sm text-grey">Référence interne</dt><dd className="font-medium">{o.internalRef}</dd></div>}<div><dt className="text-sm text-grey">Transporteur</dt><dd className="font-medium">{sh.carrier ?? "Non renseigné"}{sh.tracking && `, suivi ${sh.tracking}`}</dd></div></div></dl>
        <table className="w-full"><thead><tr className="border-y border-line text-left text-sm text-grey"><th className="py-2 font-medium">Article</th><th className="py-2 text-right font-medium">Quantité livrée</th></tr></thead><tbody className="divide-y divide-line">{sh.lines.map((i, k) => <tr key={k}><td className="py-2.5">{i.name}</td><td className="tnum py-2.5 text-right font-semibold">{i.quantity}</td></tr>)}</tbody></table>
        <div className="mt-10 grid grid-cols-2 gap-8 text-sm text-grey"><p className="h-24 rounded-lg border border-line p-3">Réserves éventuelles</p><p className="h-24 rounded-lg border border-line p-3">Nom, date et signature du destinataire</p></div>{o.isDemo && <p className="mt-6 text-sm text-grey">Document issu de données de démonstration.</p>}</section>)}</main>
  );
}
