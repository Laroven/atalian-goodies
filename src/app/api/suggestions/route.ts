import { getSession } from "@/server/auth/session";
import { listProducts } from "@/server/services/catalog";

/** Recherche instantanée : lecture seule, rien n'est enregistré pendant la frappe. */
export async function GET(req: Request) {
  const s = await getSession();
  if (!s || !s.permissions.has("catalog.view")) return Response.json({ error: "Authentification requise" }, { status: 401 });
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80).trim();
  if (q.length < 2) return Response.json([]);
  const { items } = await listProducts(s, { q, limit: 6 });
  return Response.json(items.map((i) => ({ slug: i.slug, name: i.name, category: i.category, image: i.image, unitCents: i.unitCents })), { headers: { "cache-control": "private, max-age=30" } });
}
