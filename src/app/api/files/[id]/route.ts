import { getSession } from "@/server/auth/session";
import { openFile } from "@/server/services/files";

export async function GET(req: Request, { params }: RouteContext<"/api/files/[id]">) {
  const s = await getSession();
  if (!s) return Response.json({ error: "Authentification requise" }, { status: 401 });
  const { id } = await params, q = new URL(req.url).searchParams;
  const f = /^[0-9a-f-]{36}$/.test(id) ? await openFile(s, id, Number(q.get("exp")), q.get("sig") ?? "") : null;
  if (!f) return new Response("Lien expiré ou fichier non autorisé. Rechargez la page pour obtenir un nouveau lien.", { status: 404 });
  const inline = f.mime.startsWith("image/") || f.mime === "application/pdf";
  return new Response(new Uint8Array(f.data), { headers: { "content-type": f.mime, "content-disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name)}`, "cache-control": "private, no-store", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}
