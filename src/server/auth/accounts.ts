import "server-only";
import { z } from "zod";
import { DomainError } from "@/domain/errors";
import { withService, type Tx } from "../db";
import { env, mfaRequiredForAdmins } from "../env";
import { audit } from "../services/audit";
import { sendMail } from "../services/mail";
import { clearRate, rateLimit } from "../services/rate-limit";
import { checkTotp, decrypt, encrypt, hashPassword, newToken, newTotpSecret, sha256, verifyPassword } from "./crypto";

/*
 * Fournisseur d'identité LOCAL. Les sessions applicatives (table sessions) sont indépendantes de la vérification
 * du mot de passe : Supabase Auth ou Microsoft Entra ID remplaceront `verifyCredentials` et les jetons
 * d'invitation sans toucher aux permissions ni aux sessions. Voir docs/INTEGRATIONS.md.
 */
export const passwordSchema = z
  .string()
  .min(12, "12 caractères minimum.")
  .max(128)
  .refine((p) => /[a-zà-ÿ]/.test(p) && /[A-ZÀ-Þ]/.test(p) && /\d/.test(p), "Ajoutez une majuscule, une minuscule et un chiffre.");

export type Session = {
  id: string; userId: string; orgId: string; orgName: string; name: string; email: string;
  roleKey: string; roleName: string; side: "client" | "provider"; isAdmin: boolean;
  regionId: string | null; agencyId: string | null; costCenterId: string | null;
  mfaVerified: boolean; mfaEnrolled: boolean; permissions: ReadonlySet<string>;
};
const DUMMY = hashPassword("mot-de-passe-factice");
const BAD = "Identifiant ou mot de passe incorrect.";

async function verifyCredentials(tx: Tx, identifier: string, password: string) {
  const [u] = await tx<{ id: string; status: string; organization_id: string; full_name: string; password_hash: string | null }[]>`
    select p.id, p.status, m.organization_id, p.full_name, c.password_hash from profiles p
    join memberships m on m.user_id = p.id left join local_credentials c on c.user_id = p.id
    where lower(p.email) = lower(${identifier}) or lower(p.username) = lower(${identifier}) order by m.created_at limit 1`;
  // Vérification systématique, même sans compte : le temps de réponse ne révèle pas l'existence d'un utilisateur.
  const ok = await verifyPassword(password, u?.password_hash ?? (await DUMMY));
  return ok && u?.status === "active" && u.password_hash ? u : null;
}

async function createSession(tx: Tx, userId: string, orgId: string, userAgent: string) {
  const token = newToken();
  await tx`insert into sessions (token_hash, user_id, organization_id, user_agent, expires_at)
    values (${sha256(token)}, ${userId}, ${orgId}, ${userAgent.slice(0, 200)}, now() + make_interval(hours => ${env().SESSION_MAX_HOURS}))`;
  await tx`update profiles set last_login_at = now() where id = ${userId}`;
  return token;
}

export async function login(identifier: string, password: string, meta: { ip: string; userAgent: string }) {
  const id = identifier.trim().toLowerCase();
  // Sans proxy de confiance, l'adresse est inconnue : une limite commune bloquerait tout le monde.
  if (meta.ip !== "directe") await rateLimit("login:ip", meta.ip, 60, 15);
  await rateLimit("login:id", id, 6, 15, "Trop de tentatives sur ce compte. Réessayez dans 15 minutes.");
  const token = await withService(async (tx) => {
    const u = await verifyCredentials(tx, id, password);
    if (!u) return null;
    await audit(tx, { userId: u.id, orgId: u.organization_id, name: u.full_name }, "auth.login", "session", null);
    return createSession(tx, u.id, u.organization_id, meta.userAgent);
  });
  if (!token) {
    await withService((tx) => audit(tx, { userId: null, orgId: null, name: "Anonyme" }, "auth.login_failed", "session", null, { identifiant: sha256(id).slice(0, 12) }));
    throw new DomainError(BAD, "forbidden");
  }
  await clearRate("login:id", id);
  return token;
}

/** Charge la session et les droits effectifs à chaque requête : une désactivation prend effet immédiatement. */
export const loadSession = (token: string): Promise<Session | null> =>
  withService(async (tx) => {
    const [s] = await tx<(Omit<Session, "permissions"> & { perms: string[] })[]>`
      update sessions s set last_seen_at = now() from profiles p, memberships m, roles r, organizations o
      where s.token_hash = ${sha256(token)} and s.expires_at > now()
        and s.last_seen_at > now() - make_interval(mins => ${env().SESSION_IDLE_MINUTES})
        and p.id = s.user_id and p.status = 'active' and m.user_id = p.id and m.organization_id = s.organization_id
        and r.id = m.role_id and o.id = m.organization_id and o.is_active
      returning s.id, p.id "userId", o.id "orgId", o.name "orgName", p.full_name "name", p.email, r.key "roleKey", r.name "roleName",
        r.side, r.is_admin "isAdmin", m.region_id "regionId", m.agency_id "agencyId", m.cost_center_id "costCenterId",
        s.mfa_verified "mfaVerified", exists(select 1 from mfa_factors f where f.user_id = p.id and f.confirmed_at is not null) "mfaEnrolled",
        array(select permission_key from role_permissions rp where rp.role_id = r.id) perms`;
    if (!s) return null;
    const { perms, ...rest } = s;
    return { ...rest, permissions: new Set(perms) };
  });

/** Étape MFA encore due : inscription, saisie du code, ou rien. */
export const mfaStep = (s: Session): "enroll" | "verify" | null =>
  s.mfaVerified ? null : s.mfaEnrolled ? "verify" : (s.isAdmin || s.permissions.has("approvals.review")) && mfaRequiredForAdmins() ? "enroll" : null;

export const logout = (token: string) => withService((tx) => tx`delete from sessions where token_hash = ${sha256(token)}`);

/* — MFA — */
export async function startMfaEnrollment(s: Session) {
  if (s.mfaEnrolled) throw new DomainError("La double authentification est déjà active.");
  const secret = await withService(async (tx) => {
    const [f] = await tx<{ secret_encrypted: string }[]>`select secret_encrypted from mfa_factors where user_id = ${s.userId} and confirmed_at is null`;
    if (f) return decrypt(f.secret_encrypted, env().APP_SECRET);
    const fresh = newTotpSecret();
    await tx`insert into mfa_factors (user_id, secret_encrypted) values (${s.userId}, ${encrypt(fresh, env().APP_SECRET)}) on conflict do nothing`;
    return fresh;
  });
  return { secret, uri: `otpauth://totp/${encodeURIComponent("ATALIAN Goodies")}:${encodeURIComponent(s.email)}?secret=${secret}&issuer=${encodeURIComponent("ATALIAN Goodies")}` };
}
export async function verifyMfa(s: Session, code: string) {
  await rateLimit("mfa", s.userId, 8, 15);
  await withService(async (tx) => {
    const [f] = await tx<{ secret_encrypted: string; confirmed_at: Date | null; last_counter: number | null }[]>`
      select secret_encrypted, confirmed_at, last_counter from mfa_factors where user_id = ${s.userId} for update`;
    const counter = f && checkTotp(decrypt(f.secret_encrypted, env().APP_SECRET), code, f.last_counter);
    if (!counter) throw new DomainError("Code incorrect ou expiré.");
    await tx`update mfa_factors set confirmed_at = coalesce(confirmed_at, now()), last_counter = ${counter} where user_id = ${s.userId}`;
    await tx`update sessions set mfa_verified = true where id = ${s.id}`;
    if (!f.confirmed_at) await audit(tx, s, "auth.mfa_enabled", "profile", s.userId);
  });
}

/* — Invitations et réinitialisation — */
export async function issueToken(tx: Tx, kind: "invite" | "reset", user: { id: string; email: string; name: string; orgId: string | null }) {
  const token = newToken();
  await tx`update auth_tokens set used_at = now() where user_id = ${user.id} and kind = ${kind} and used_at is null`;
  await tx`insert into auth_tokens (kind, token_hash, user_id, expires_at) values (${kind}, ${sha256(token)}, ${user.id}, now() + ${kind === "invite" ? "7 days" : "45 minutes"}::interval)`;
  const path = kind === "invite" ? "invitation" : "reinitialisation";
  await sendMail(tx, {
    orgId: user.orgId, to: user.email, template: kind, dedupeKey: `${kind}:${sha256(token).slice(0, 24)}`,
    subject: kind === "invite" ? "Votre accès à la plateforme goodies ATALIAN" : "Réinitialisation de votre mot de passe",
    title: kind === "invite" ? `Bienvenue ${user.name}` : "Choisissez un nouveau mot de passe",
    body: kind === "invite"
      ? "Un compte vient d'être créé pour vous. Choisissez votre mot de passe pour activer votre accès. Ce lien est valable 7 jours."
      : "Vous avez demandé à réinitialiser votre mot de passe. Ce lien est valable 45 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
    cta: { label: kind === "invite" ? "Activer mon compte" : "Choisir un mot de passe", href: `/${path}/${token}` },
  });
}
export async function requestReset(identifier: string, ip: string) {
  const id = identifier.trim().toLowerCase();
  if (ip !== "directe") await rateLimit("reset:ip", ip, 20, 60);
  await rateLimit("reset:id", id, 4, 60);
  await withService(async (tx) => {
    const [u] = await tx<{ id: string; email: string; full_name: string; organization_id: string }[]>`
      select id, email, full_name, organization_id from profiles where (lower(email) = ${id} or lower(username) = ${id}) and status = 'active'`;
    if (u) await issueToken(tx, "reset", { id: u.id, email: u.email, name: u.full_name, orgId: u.organization_id });
  });
}
export const tokenIsValid = (kind: "invite" | "reset", token: string) =>
  withService(async (tx) => (await tx`select 1 from auth_tokens where kind = ${kind} and token_hash = ${sha256(token)} and used_at is null and expires_at > now()`).length > 0);

export async function setPasswordWithToken(kind: "invite" | "reset", token: string, password: string) {
  const hash = await hashPassword(password);
  await withService(async (tx) => {
    // UPDATE … RETURNING : le jeton est consommé une seule fois, même en cas d'envois simultanés.
    const [t] = await tx<{ user_id: string }[]>`update auth_tokens set used_at = now()
      where kind = ${kind} and token_hash = ${sha256(token)} and used_at is null and expires_at > now() returning user_id`;
    if (!t) throw new DomainError("Ce lien n'est plus valable. Demandez-en un nouveau.");
    const [u] = await tx<{ full_name: string; organization_id: string; status: string }[]>`select full_name, organization_id, status from profiles where id = ${t.user_id}`;
    if (!u || u.status === "disabled") throw new DomainError("Ce compte est désactivé.", "forbidden");
    await tx`insert into local_credentials (user_id, password_hash) values (${t.user_id}, ${hash})
      on conflict (user_id) do update set password_hash = excluded.password_hash, updated_at = now()`;
    await tx`update profiles set status = 'active' where id = ${t.user_id}`;
    await tx`delete from sessions where user_id = ${t.user_id}`;
    await audit(tx, { userId: t.user_id, orgId: u.organization_id, name: u.full_name }, kind === "invite" ? "auth.account_activated" : "auth.password_reset", "profile", t.user_id);
  });
}
export async function changePassword(s: Session, current: string, next: string) {
  await rateLimit("password:change", s.userId, 6, 15);
  const hash = await hashPassword(next);
  await withService(async (tx) => {
    const [c] = await tx<{ password_hash: string }[]>`select password_hash from local_credentials where user_id = ${s.userId}`;
    if (!c || !(await verifyPassword(current, c.password_hash))) throw new DomainError("Mot de passe actuel incorrect.");
    await tx`update local_credentials set password_hash = ${hash}, updated_at = now() where user_id = ${s.userId}`;
    await tx`delete from sessions where user_id = ${s.userId} and id <> ${s.id}`;
    await audit(tx, s, "auth.password_changed", "profile", s.userId);
  });
}
