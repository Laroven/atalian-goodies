"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import "@/server/zod-fr";
import { toFailure, type Result } from "@/server/action";
import { login, logout, passwordSchema, requestReset, setPasswordWithToken, verifyMfa } from "@/server/auth/accounts";
import { clearSessionCookie, getRawSession, readSessionToken, requestMeta, setSessionCookie } from "@/server/auth/session";

const fail = (error: string): Result<never> => ({ ok: false, error });
export async function loginAction(_: unknown, form: FormData): Promise<Result<never>> {
  const p = z.object({ identifier: z.string().min(1).max(200), password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(form));
  if (!p.success) return fail("Renseignez votre identifiant et votre mot de passe.");
  try { await setSessionCookie(await login(p.data.identifier, p.data.password, await requestMeta())); } catch (e) { return toFailure(e); }
  redirect("/");
}
export async function logoutAction() {
  const t = await readSessionToken();
  if (t) await logout(t);
  await clearSessionCookie();
  redirect("/connexion");
}
export async function mfaAction(_: unknown, form: FormData): Promise<Result<never>> {
  const s = await getRawSession(), code = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!s) redirect("/connexion");
  if (!/^\d{6}$/.test(code)) return fail("Saisissez les 6 chiffres affichés par votre application.");
  try { await verifyMfa(s, code); } catch (e) { return toFailure(e); }
  redirect("/");
}
export async function forgotAction(_: unknown, form: FormData): Promise<Result<true>> {
  const id = String(form.get("identifier") ?? "").trim().slice(0, 200);
  if (!id) return fail("Renseignez votre adresse ou votre identifiant.");
  try { await requestReset(id, (await requestMeta()).ip); } catch (e) { return toFailure(e); }
  return { ok: true, data: true };
}
export async function setPasswordAction(_: unknown, form: FormData): Promise<Result<true>> {
  const f = Object.fromEntries(form) as Record<string, string>, p = passwordSchema.safeParse(f.password);
  if (f.kind !== "invite" && f.kind !== "reset") return fail("Lien invalide.");
  if (!p.success) return fail(p.error.issues[0]!.message);
  if (f.password !== f.confirm) return fail("Les deux mots de passe sont différents.");
  try { await setPasswordWithToken(f.kind, String(f.token), p.data); } catch (e) { return toFailure(e); }
  return { ok: true, data: true };
}
