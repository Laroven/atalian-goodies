/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import type { Metadata } from "next";
import Link from "next/link";
import { DataTable } from "@/components/admin/data-table";
import { Badge, PageHeader } from "@/components/kit";
import { APPROVAL_STATUS } from "@/domain/labels";
import { dateTime, str } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { requireUser } from "@/server/auth/session";
import { listApprovals } from "@/server/services/approvals";
export const metadata: Metadata = { title: "Validations" };
export default async function Page({ searchParams }: PageProps<"/admin/validations">) {
  const s = await requireUser(["approvals.review", "orders.view_all"]), rows = await listApprovals(s), want = str((await searchParams).etat) ?? "";
  return (
    <><PageHeader title="Validations" intro={s.permissions.has("approvals.review") ? "Chaque support reste bloqué jusqu'à votre décision." : "Suivi des décisions du service communication. La décision lui est réservée."} />
      <DataTable caption="Demandes de validation" empty="Aucune demande de validation." initial={{ status: want }} filters={[{ key: "status", label: "Tous les états", options: [["compose", "Visuel à composer"] as [string, string]].concat(Object.entries(APPROVAL_STATUS).filter(([k]) => k !== "cancelled").map(([k, v]): [string, string] => [k, v.label])) }]} cols={[{ label: "Demande", sort: true }, { label: "Commande", sort: true }, { label: "Demandeur", sort: true }, { label: "Version", right: true }, { label: "Reçue le", sort: true }, { label: "État", sort: true }]}
        rows={rows.map((r) => ({ id: r.id, tags: { status: r.status === "pending" && !r.hasFile ? "compose" : r.status }, search: `${r.title} ${r.product} ${r.number} ${r.requester} ${r.region}`, sort: [r.title, r.number, r.requester, r.version, +new Date(r.at), r.status], cells: [<div key="t" className="flex items-center gap-3"><img src={mediaUrl(r.image, 160)} alt="" width={48} height={48} className="size-12 rounded-lg bg-surface object-cover" /><span><Link href={`/admin/validations/${r.id}`} className="font-semibold hover:text-orange-deep">{r.title}</Link><span className="block text-sm text-grey">{r.product}, {r.quantity} ex.</span></span></div>, <span key="n" className="whitespace-nowrap">{r.number}</span>, <span key="r">{r.requester}<span className="block text-sm text-grey">{r.region}</span></span>, r.version, <span key="d" className="whitespace-nowrap">{dateTime(r.at)}</span>, <Badge key="s" tone={APPROVAL_STATUS[r.status]?.tone}>{r.status === "pending" && !r.hasFile ? "Visuel à composer" : APPROVAL_STATUS[r.status]?.label}</Badge>] }))} /></>
  );
}
