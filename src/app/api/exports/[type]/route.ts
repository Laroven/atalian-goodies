import { centsToCsv, toCsv } from "@/domain/csv";
import { BILLING_STATUS, GAP_STATUS, PRODUCT_STATUS, STOCKED, SUPPLY_MODE } from "@/domain/labels";
import { STATUS } from "@/domain/order-state";
import type { Permission } from "@/domain/permissions";
import { dayOr, isoDay, shortDate, uuidOr } from "@/lib/format";
import type { Session } from "@/server/auth/accounts";
import { getSession } from "@/server/auth/session";
import { withService } from "@/server/db";
import { audit } from "@/server/services/audit";
import { batchLines } from "@/server/services/billing";
import { listGaps } from "@/server/services/needs";
import { listOrders } from "@/server/services/orders";
import { CSV_COLUMNS, listAdminProducts } from "@/server/services/products";
import { dashboard, listStock } from "@/server/services/stats";
import { toXlsx, type Cell, type ColumnKind } from "@/server/xlsx";

type Table = { name: string; sheet: string; cols: [string, ColumnKind?][]; rows: Cell[][] };
type Export = { any: Permission[]; build: (s: Session, q: (k: string) => string | undefined) => Promise<Table | null> };
const euro = (c: number | null | undefined) => (c == null ? null : c / 100);

/** Chaque export relit les données avec les droits de la personne connectée : la RLS s'applique comme à l'écran. */
const EXPORTS: Record<string, Export> = {
  commandes: { any: ["orders.view_region", "orders.view_all", "orders.manage"], build: async (s, q) => {
    const { rows } = await listOrders(s, { q: q("q"), status: q("status"), regionId: uuidOr(q("regionId")), agencyId: uuidOr(q("agencyId")), from: dayOr(q("from")), to: dayOr(q("to")), limit: 10000 });
    return { name: "commandes", sheet: "Commandes", cols: [["Numéro"], ["Date"], ["Demandeur"], ["Région"], ["Agence"], ["Articles"], ["Unités", "int"], ["Statut"], ["Facturation"], ["Total HT", "euro"], ["Total TTC", "euro"]],
      rows: rows.map((o) => [o.number, shortDate(o.placedAt), o.requester, o.region, o.agency, o.summary, o.units, STATUS[o.status].label, BILLING_STATUS[o.billingStatus]?.label, euro(o.netCents), euro(o.totalCents)]) };
  } },
  facturation: { any: ["billing.view"], build: async (s, q) => {
    const id = uuidOr(q("id")), lines = id ? await batchLines(s, id) : [];
    if (!lines.length) return null;
    const seen = new Set<string>();
    return { name: `facturation-${lines[0]!.batch}`, sheet: lines[0]!.batch, cols: [["Regroupement"], ["Commande"], ["Date"], ["Client facturé"], ["Demandeur"], ["Région"], ["Agence"], ["Entité juridique"], ["Centre de coût"], ["Référence interne"], ["Référence"], ["SKU"], ["Désignation"], ["Quantité", "int"], ["PU HT", "euro"], ["Total HT", "euro"], ["Livraison HT", "euro"], ["TVA %", "int"]],
      rows: lines.map((l) => { const first = !seen.has(l.number); seen.add(l.number); return [l.batch, l.number, shortDate(l.placed), l.billTo, l.requester, l.region, l.agency, l.entity, l.costCenter, l.internalRef, l.ref, l.sku, l.name, l.quantity, euro(l.unit), euro(l.line), first ? euro(l.shipping) : 0, l.vatBp / 100]; }) };
  } },
  statistiques: { any: ["stats.view", "stats.view_region"], build: async (s, q) => {
    const from = dayOr(q("from")), to = dayOr(q("to"));
    if (!from || !to || from > to) return null;
    const d = await dashboard(s, { from, to, regionId: uuidOr(q("regionId")), agencyId: uuidOr(q("agencyId")), categoryId: uuidOr(q("categoryId")), productId: uuidOr(q("productId")), status: q("status") });
    return { name: `statistiques-${from}-${to}`, sheet: "Statistiques", cols: [["Axe"], ["Libellé"], ["Commandes", "int"], ["Unités", "int"], ["Dépense HT", "euro"]],
      rows: [...d.series.map((x) => ["Période", shortDate(x.at), x.orders, null, euro(x.spend)]), ...d.regions.map((x) => ["Région", x.label, x.orders, null, euro(x.spend)]), ...d.agencies.map((x) => ["Agence", x.label, x.orders, null, euro(x.spend)]), ...d.products.map((x) => ["Produit", x.label, null, x.units, euro(x.spend)])] };
  } },
  recherches: { any: ["searches.view"], build: async (s) => ({ name: "recherches-sans-resultat", sheet: "Recherches", cols: [["Terme"], ["Occurrences", "int"], ["Première"], ["Dernière"], ["État"]], rows: (await listGaps(s)).map((g) => [g.label, g.occurrences, shortDate(g.first), shortDate(g.last), GAP_STATUS[g.status]?.label]) }) },
  produits: { any: ["catalog.manage"], build: async (s) => ({ name: "produits", sheet: "Produits", cols: [["Référence"], ["Nom"], ["Catégorie"], ["Statut"], ["Approvisionnement"], ["Variantes", "int"], ["Disponible", "int"], ["Prix HT dès", "euro"]], rows: (await listAdminProducts(s, {})).map((p) => [p.ref, p.name, p.category, PRODUCT_STATUS[p.status]?.label, SUPPLY_MODE[p.supplyMode], p.variants, STOCKED.includes(p.supplyMode) ? p.available : null, euro(p.fromCents)]) }) },
  stocks: { any: ["stock.view"], build: async (s) => ({ name: "stocks", sheet: "Stocks", cols: [["Produit"], ["Variante"], ["SKU"], ["Entrepôt"], ["Physique", "int"], ["Réservé", "int"], ["Disponible", "int"], ["Attendu", "int"], ["Seuil", "int"]], rows: (await listStock(s, {})).map((r) => [r.name, r.label, r.sku, r.warehouse, r.physical, r.reserved, r.available, r.incoming, r.threshold]) }) },
  "modele-import": { any: ["catalog.manage"], build: async () => ({ name: "modele-import-produits", sheet: "Modèle", cols: CSV_COLUMNS.map((c) => [c]), rows: [] }) },
};
export async function GET(req: Request, ctx: RouteContext<"/api/exports/[type]">) {
  const s = await getSession(), type = (await ctx.params).type, e = Object.hasOwn(EXPORTS, type) ? EXPORTS[type]! : null;
  if (!s) return Response.json({ error: "Authentification requise" }, { status: 401 });
  // Le modèle d'import ne contient aucune donnée : il ne demande pas le droit d'export.
  if (!e || !e.any.some((p) => s.permissions.has(p)) || (type !== "modele-import" && !s.permissions.has("exports.run"))) return Response.json({ error: "Export introuvable" }, { status: 404 });
  const url = new URL(req.url).searchParams, xlsx = url.get("format") === "xlsx", t = await e.build(s, (k) => url.get(k)?.slice(0, 200) || undefined);
  if (!t) return Response.json({ error: "Aucune donnée à exporter" }, { status: 404 });
  if (type !== "modele-import") await withService((tx) => audit(tx, s, "export.run", "export", type, { format: xlsx ? "xlsx" : "csv", lignes: t.rows.length }));
  const head = t.cols.map((c) => c[0]), kinds = t.cols.map((c) => c[1] ?? "text");
  const body = xlsx ? new Uint8Array(toXlsx(t.sheet, head, kinds, t.rows)) : toCsv(head, t.rows.map((r) => r.map((v, i) => (kinds[i] === "euro" && typeof v === "number" ? centsToCsv(Math.round(v * 100)) : v))));
  return new Response(body, { headers: { "content-type": xlsx ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${t.name}-${isoDay(new Date())}.${xlsx ? "xlsx" : "csv"}"`, "cache-control": "private, no-store" } });
}
