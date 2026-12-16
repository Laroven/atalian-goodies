import "server-only";
import { z } from "zod";
import { DomainError } from "@/domain/errors";
import { CLIENT_ONLY, PERMISSIONS, PROVIDER_ONLY, type Permission } from "@/domain/permissions";
import { issueToken, type Session } from "../auth/accounts";
import { withService, withUser, type Tx } from "../db";
import { audit } from "./audit";
import { sendMail } from "./mail";

const opt = z.union([z.uuid(), z.literal("")]).transform((v) => v || null);
export const userSchema = z.object({
  id: opt, fullName: z.string().trim().min(2, "Nom attendu.").max(120), email: z.email("Adresse e-mail invalide.").max(200),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/, "3 à 40 caractères : lettres, chiffres, point, tiret."),
  jobTitle: z.string().trim().max(120), roleId: z.uuid("Choisissez un rôle."), regionId: opt, agencyId: opt, costCenterId: opt,
});
/**
 * Règles anti-escalade : un client ne gère que des comptes clients sans droit interne Fanystyle, Fanystyle ne crée ni ne modifie
 * un compte valideur (séparation des responsabilités), et personne ne modifie son propre rôle.
 */
async function guard(tx: Tx, s: Session, roleId: string, targetId: string | null, regionId: string | null) {
  const [role] = await tx<{ side: string; key: string; is_admin: boolean; perms: string[] }[]>`select side, key, is_admin, array(select permission_key from role_permissions where role_id = roles.id) perms from roles where id = ${roleId}`;
  if (!role) throw new DomainError("Rôle inconnu.");
  if (s.side === "client" && role.side !== "client") throw new DomainError("Ce rôle est réservé à Fanystyle.", "forbidden");
  const regional = !s.permissions.has("users.manage");
  if (regional && (role.key !== "collaborateur" || regionId !== s.regionId || !regionId)) throw new DomainError("Vous ne pouvez gérer que les collaborateurs de votre région.", "forbidden");
  // L'administrateur client délègue les rôles clients existants (communication, régional) ; jamais un droit interne Fanystyle.
  if (s.side === "client" && role.perms.some((p) => PROVIDER_ONLY.includes(p as Permission))) throw new DomainError("Ce rôle comporte des droits internes Fanystyle.", "forbidden");
  if (s.side === "provider" && role.perms.some((p) => CLIENT_ONLY.includes(p as Permission))) throw new DomainError("Les comptes qui valident les supports sont gérés par l'administrateur ATALIAN.", "forbidden");
  if (!targetId) return;
  const [t] = await tx<{ role_id: string; side: string; key: string; region_id: string | null }[]>`select m.role_id, r.side, r.key, m.region_id from memberships m join roles r on r.id = m.role_id where m.user_id = ${targetId} and m.organization_id = ${s.orgId} for update of m`;
  if (!t) throw new DomainError("Utilisateur introuvable.", "not_found");
  if (s.side === "client" && t.side !== "client") throw new DomainError("Les comptes Fanystyle ne sont pas gérés ici.", "forbidden");
  if (regional && (t.region_id !== s.regionId || t.key !== "collaborateur")) throw new DomainError("Utilisateur hors de votre périmètre.", "forbidden");
  if (s.side === "provider" && (await tx`select 1 from role_permissions where role_id = ${t.role_id} and permission_key = any(${CLIENT_ONLY})`).length) throw new DomainError("Les comptes qui valident les supports sont gérés par l'administrateur ATALIAN.", "forbidden");
  if (targetId === s.userId && t.role_id !== roleId) throw new DomainError("Vous ne pouvez pas modifier votre propre rôle.", "forbidden");
}
export const saveUser = (s: Session, i: z.output<typeof userSchema>) => withService(async (tx) => {
  await guard(tx, s, i.roleId, i.id, i.regionId);
  const [scope] = await tx<{ ok: boolean }[]>`select (${i.regionId}::uuid is null or exists(select 1 from regions where id = ${i.regionId} and organization_id = ${s.orgId}))
    and (${i.agencyId}::uuid is null or exists(select 1 from agencies where id = ${i.agencyId} and organization_id = ${s.orgId} and (${i.regionId}::uuid is null or region_id = ${i.regionId})))
    and (${i.costCenterId}::uuid is null or exists(select 1 from cost_centers where id = ${i.costCenterId} and organization_id = ${s.orgId})) ok`;
  if (!scope!.ok) throw new DomainError("L'agence doit appartenir à la région choisie.");
  if (i.id) {
    const [before] = await tx`select m.role_id, m.region_id, m.agency_id, p.email, p.username, p.status from memberships m join profiles p on p.id = m.user_id where m.user_id = ${i.id} and m.organization_id = ${s.orgId}`;
    await tx`update profiles set full_name = ${i.fullName}, email = ${i.email}, username = ${i.username}, job_title = ${i.jobTitle || null} where id = ${i.id}`;
    await tx`update memberships set role_id = ${i.roleId}, region_id = ${i.regionId}, agency_id = ${i.agencyId}, cost_center_id = ${i.costCenterId} where user_id = ${i.id} and organization_id = ${s.orgId}`;
    if (before!.role_id !== i.roleId) await tx`delete from sessions where user_id = ${i.id}`;
    await audit(tx, s, "user.updated", "profile", i.id, { avant: before, apres: { role_id: i.roleId, region_id: i.regionId, agency_id: i.agencyId, email: i.email, username: i.username } });
    if (before!.email.toLowerCase() !== i.email.toLowerCase()) {
      // Nouvelle adresse : anciens liens et sessions perdent toute valeur, l'ancien destinataire est averti.
      await tx`update auth_tokens set used_at = now() where user_id = ${i.id} and used_at is null`;
      await tx`delete from sessions where user_id = ${i.id}`;
      if (before!.status === "invited") await issueToken(tx, "invite", { id: i.id, email: i.email, name: i.fullName, orgId: s.orgId });
      else await sendMail(tx, { orgId: s.orgId, to: before!.email, template: "email_changed", dedupeKey: `email_changed:${crypto.randomUUID()}`, subject: "L'adresse de votre compte a changé", title: "Adresse e-mail modifiée", body: "L'adresse associée à votre compte sur la plateforme goodies ATALIAN vient d'être modifiée par un administrateur. Si vous n'êtes pas au courant, prévenez votre administrateur sans attendre." });
    }
    return { id: i.id };
  }
  const [org] = await tx<{ id: string }[]>`select id from organizations where id = ${s.orgId} and (select side from roles where id = ${i.roleId}) = 'client' union all select id from organizations where kind = 'provider' and (select side from roles where id = ${i.roleId}) = 'provider' limit 1`;
  const [u] = await tx<{ id: string }[]>`insert into profiles (organization_id, email, username, full_name, job_title) values (${org!.id}, ${i.email}, ${i.username}, ${i.fullName}, ${i.jobTitle || null}) returning id`;
  await tx`insert into memberships (user_id, organization_id, role_id, region_id, agency_id, cost_center_id) values (${u!.id}, ${s.orgId}, ${i.roleId}, ${i.regionId}, ${i.agencyId}, ${i.costCenterId})`;
  await issueToken(tx, "invite", { id: u!.id, email: i.email, name: i.fullName, orgId: s.orgId });
  await audit(tx, s, "user.invited", "profile", u!.id, { role: i.roleId });
  return { id: u!.id };
});
export const setUserState = (s: Session, id: string, to: "disable" | "enable" | "reinvite" | "reset_mfa") => withService(async (tx) => {
  if (id === s.userId) throw new DomainError("Vous ne pouvez pas modifier l'état de votre propre compte.", "forbidden");
  const [m] = await tx<{ role_id: string; region_id: string | null }[]>`select role_id, region_id from memberships where user_id = ${id} and organization_id = ${s.orgId}`;
  if (!m) throw new DomainError("Utilisateur introuvable.", "not_found");
  // Couper un accès reste toujours possible : c'est une mesure de protection, pas un pouvoir.
  if (!(to === "disable" && s.permissions.has("users.manage") && s.side === "provider")) await guard(tx, s, m.role_id, id, m.region_id);
  const [u] = await tx<{ email: string; full_name: string; status: string; has: boolean }[]>`select email, full_name, status, exists(select 1 from local_credentials c where c.user_id = profiles.id) has from profiles where id = ${id} for update`;
  if (to === "disable") { await tx`update profiles set status = 'disabled' where id = ${id}`; await tx`delete from sessions where user_id = ${id}`; await tx`update auth_tokens set used_at = now() where user_id = ${id} and used_at is null`; }
  else if (to === "enable") await tx`update profiles set status = ${u!.has ? "active" : "invited"} where id = ${id}`;
  else if (to === "reset_mfa") { await tx`delete from mfa_factors where user_id = ${id}`; await tx`delete from sessions where user_id = ${id}`; }
  else { if (u!.status !== "invited") throw new DomainError("Ce compte est déjà activé."); await issueToken(tx, "invite", { id, email: u!.email, name: u!.full_name, orgId: s.orgId }); }
  await audit(tx, s, `user.${to}`, "profile", id);
});
export type UserRow = { id: string; fullName: string; email: string; username: string; jobTitle: string | null; status: string; roleId: string; role: string; side: string; regionId: string | null; region: string | null; agencyId: string | null; agency: string | null; costCenterId: string | null; lastLogin: Date | null; mfa: boolean };
export const listUsers = (s: Session) => withUser(s, (tx) => tx<UserRow[]>`select p.id, p.full_name "fullName", p.email, p.username, p.job_title "jobTitle", p.status, r.id "roleId", r.name role, r.side, m.region_id "regionId", g.name region, m.agency_id "agencyId", a.name agency, m.cost_center_id "costCenterId", p.last_login_at "lastLogin", app.has_mfa(p.id) mfa
  from memberships m join profiles p on p.id = m.user_id join roles r on r.id = m.role_id left join regions g on g.id = m.region_id left join agencies a on a.id = m.agency_id
  where m.organization_id = ${s.orgId} ${s.side === "client" ? tx`and r.side = 'client'` : tx``} ${s.permissions.has("users.view") ? tx`` : tx`and m.region_id = ${s.regionId}`} order by r.side, p.full_name limit 1000`);
export const listRoles = (s: Session) => withUser(s, (tx) => tx<{ id: string; key: string; name: string; description: string | null; side: string; isAdmin: boolean; permissions: string[]; users: number }[]>`select r.id, r.key, r.name, r.description, r.side, r.is_admin "isAdmin", array(select permission_key from role_permissions where role_id = r.id) permissions, (select count(*)::int from memberships m where m.role_id = r.id) users from roles r ${s.side === "client" ? tx`where r.side = 'client'` : tx``} order by r.side, r.name`);
export const setRolePermissions = (s: Session, roleId: string, perms: string[]) => withService(async (tx) => {
  if (s.side !== "provider") throw new DomainError("Réservé à Fanystyle.", "forbidden");
  const [r] = await tx<{ key: string; side: string; before: string[] }[]>`select key, side, array(select permission_key from role_permissions where role_id = roles.id) before from roles where id = ${roleId} for update`;
  if (!r) throw new DomainError("Rôle introuvable.", "not_found");
  if (perms.some((p) => !(p in PERMISSIONS))) throw new DomainError("Permission inconnue.");
  if (r.side === "client" && perms.some((p) => PROVIDER_ONLY.includes(p as Permission))) throw new DomainError("Les droits internes Fanystyle (coûts, fournisseurs, réapprovisionnements) ne peuvent pas être attribués à un rôle client.", "forbidden");
  if (r.side === "provider" && perms.some((p) => CLIENT_ONLY.includes(p as Permission))) throw new DomainError("La validation des supports revient au service communication d'ATALIAN : elle ne peut pas être attribuée à Fanystyle.", "forbidden");
  if (r.key === s.roleKey) throw new DomainError("Vous ne pouvez pas modifier les droits de votre propre rôle.", "forbidden");
  if (r.key === "fanystyle_admin" && !["roles.manage", "users.manage", "settings.manage"].every((p) => perms.includes(p))) throw new DomainError("L'administrateur Fanystyle doit conserver la gestion des rôles, des utilisateurs et des paramètres.");
  await tx`delete from role_permissions where role_id = ${roleId}`;
  for (const p of new Set(perms)) await tx`insert into role_permissions values (${roleId}, ${p})`;
  await audit(tx, s, "role.updated", "role", roleId, { role: r.key, avant: r.before, apres: perms });
});
