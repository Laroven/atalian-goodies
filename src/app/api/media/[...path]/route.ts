import sharp from "sharp";
import { storage } from "@/server/adapters/storage";
import { getSession } from "@/server/auth/session";

/** Visuel d'attente neutre, dans les tons du studio photo : remplacé dès qu'un fichier existe au bon emplacement. */
const PLACEHOLDER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#F3F4F6"/><g fill="#DCE1E5"><path d="M152 178l46 20.500v60l-46-20.500zM202 198.500l46-20.500v60l-46 20.500zM202 135l46-20.500v60l-46 20.500zM252 114.500l46 20.500v60l-46-20.500z"/></g><text x="200" y="312" text-anchor="middle" font-family="Arial" font-size="15" fill="#4C575F">Visuel à venir</text></svg>`;
const cache = new Map<string, Buffer>();

export async function GET(req: Request, { params }: RouteContext<"/api/media/[...path]">) {
  const s = await getSession();
  if (!s) return Response.json({ error: "Authentification requise" }, { status: 401 });
  const key = (await params).path.join("/"), width = [160, 480, 960, 1600].find((w) => String(w) === new URL(req.url).searchParams.get("w")) ?? 480;
  // Seuls les visuels de démonstration et les images produit de l'organisation sont servis ici.
  const allowed = !key.includes("..") && (key.startsWith("demo/products/") || key.startsWith("demo/scenes/") || key.startsWith(`${s.orgId}/product_image/`));
  const id = `${key}@${width}`, hit = allowed ? cache.get(id) : undefined, src = hit ?? (allowed ? await storage.get(key) : null);
  if (!src) return new Response(PLACEHOLDER, { headers: { "content-type": "image/svg+xml", "cache-control": "private, max-age=60" } });
  const body = hit ?? (await sharp(src).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer());
  if (!hit && process.env.NODE_ENV === "production") { if (cache.size > 400) cache.delete(cache.keys().next().value!); cache.set(id, body); }
  return new Response(new Uint8Array(body), { headers: { "content-type": "image/webp", "cache-control": "private, max-age=3600", vary: "cookie" } });
}
