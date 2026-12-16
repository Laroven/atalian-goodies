import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { Permission } from "@/domain/permissions";
import { env, isProduction } from "../env";
import { loadSession, mfaStep, type Session } from "./accounts";

const name = () => (isProduction() ? "__Host-atl_session" : "atl_session");
export async function setSessionCookie(token: string) {
  (await cookies()).set(name(), token, { httpOnly: true, secure: isProduction(), sameSite: "lax", path: "/", maxAge: env().SESSION_MAX_HOURS * 3600 });
}
export const readSessionToken = async () => (await cookies()).get(name())?.value ?? null;
export const clearSessionCookie = async () => void (await cookies()).delete({ name: name(), path: "/", secure: isProduction() });

/** Session brute, y compris lorsqu'une étape MFA reste à franchir. Une seule lecture par requête. */
export const getRawSession = cache(async (): Promise<Session | null> => {
  const t = await readSessionToken();
  return t ? loadSession(t) : null;
});
/** Session pleinement authentifiée, sinon null (routes d'API et actions). */
export async function getSession() {
  const s = await getRawSession();
  return s && !mfaStep(s) ? s : null;
}
/** À appeler dans CHAQUE page protégée : un layout ne suffit pas à protéger une page. */
export async function requireUser(permission?: Permission | Permission[]): Promise<Session> {
  const s = await getRawSession();
  if (!s) redirect("/connexion");
  if (mfaStep(s)) redirect("/verification");
  if (permission && ![permission].flat().some((p) => s.permissions.has(p))) notFound();
  return s;
}
export async function requestMeta() {
  const h = await headers();
  return { ip: env().TRUST_PROXY ? (h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "inconnue") : "directe", userAgent: h.get("user-agent") ?? "" };
}
