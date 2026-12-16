import { NextResponse, type NextRequest } from "next/server";

/**
 * Politique de sécurité du contenu (nonce par requête) et première barrière : sans cookie de session, rien n'est servi.
 * L'autorisation réelle est faite page par page, action par action et en base (RLS) — jamais ici.
 */
const PUBLIC = ["/connexion", "/mot-de-passe-oublie", "/reinitialisation/", "/invitation/", "/verification"];
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl, dev = process.env.NODE_ENV === "development";
  const hasSession = req.cookies.has("atl_session") || req.cookies.has("__Host-atl_session");
  if (!hasSession && !PUBLIC.some((p) => pathname.startsWith(p))) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Authentification requise" }, { status: 401 });
    return NextResponse.redirect(new URL("/connexion", req.url));
  }
  // Sans session, aucun formulaire ne dépasse quelques kilo-octets : les envois volumineux sont refusés avant lecture.
  if (!hasSession && Number(req.headers.get("content-length") ?? 0) > 65536) return new NextResponse(null, { status: 413 });
  const nonce = btoa(crypto.randomUUID());
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("content-security-policy", csp);
  return res;
}
export const config = { matcher: ["/((?!_next/static|_next/image|brand/|favicon.ico|icon.svg).*)"] };
