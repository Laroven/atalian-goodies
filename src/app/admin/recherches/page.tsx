import type { Metadata } from "next";
import { DataTable } from "@/components/admin/data-table";
import { FormDialog } from "@/components/admin/form-dialog";
import { ExportLinks } from "@/components/admin/kit";
import { FromMap, PageHeader } from "@/components/kit";
import { GAP_STATUS } from "@/domain/labels";
import { shortDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { gapRegions, listGaps } from "@/server/services/needs";
import { gapAction } from "../actions";
export const metadata: Metadata = { title: "Recherches sans résultat" };
export default async function Page() {
  const s = await requireUser("searches.view"), [rows, regions] = await Promise.all([listGaps(s), gapRegions(s)]);
  return <><PageHeader title="Recherches sans résultat" intro="Ce que les équipes cherchent sans le trouver. Les termes proches sont regroupés et les recherches restent anonymes.">{s.permissions.has("exports.run") && <ExportLinks type="recherches" />}</PageHeader><DataTable caption="Recherches sans résultat" empty="Aucune recherche infructueuse enregistrée." filters={[{ key: "status", label: "Tous les états", options: Object.entries(GAP_STATUS).map(([k, v]) => [k, v.label]) }]} cols={[{ label: "Terme recherché", sort: true }, { label: "Recherches", right: true, sort: true }, { label: "Régions" }, { label: "Première", sort: true }, { label: "Dernière", sort: true }, { label: "État", sort: true }, { label: "Action", hide: true, right: true }]} rows={rows.map((g) => ({ id: g.id, muted: g.status === "ignored", tags: { status: g.status }, search: g.label, sort: [g.label, g.occurrences, "", +new Date(g.first), +new Date(g.last), g.status], cells: [<strong key="l" className="font-semibold">{g.label}</strong>, g.occurrences, <span key="r" className="text-sm">{regions.filter((r) => r.gapId === g.id).map((r) => `${r.region} (${r.n})`).join(", ") || "—"}</span>, shortDate(g.first), shortDate(g.last), <FromMap key="s" map={GAP_STATUS} value={g.status} />, <div key="a" className="flex justify-end"><FormDialog label="Suivre" srLabel={g.label} title={`Recherche « ${g.label} »`} description="Ajoutez le produit au catalogue, ou un synonyme si un article équivalent existe déjà." fields={[{ name: "status", label: "État", type: "select", options: Object.entries(GAP_STATUS).map(([k, v]) => [k, v.label]) }]} values={{ status: g.status }} hidden={{ id: g.id }} action={gapAction} success="Suivi mis à jour." /></div>] }))} /></>;
}
