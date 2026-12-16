import "server-only";
import type { Session } from "../auth/accounts";
import { decrypt } from "../auth/crypto";
import { withUser } from "../db";
import { env } from "../env";
export type LogFilters = { q?: string; entity?: string; from?: string; to?: string; page?: number };
export type LogRow = { id: number; at: Date; actor: string; action: string; entity: string; entityId: string | null; data: Record<string, unknown> };
/** Journal paginé côté serveur. La RLS masque au client les entrées internes du prestataire. */
export const listLogs = (s: Session, f: LogFilters) => withUser(s, async (tx) => {
  const size = 50, page = Math.max(1, f.page ?? 1);
  const rows = await tx<(LogRow & { total: number })[]>`select id, at, actor_label actor, action, entity, entity_id "entityId", data, count(*) over()::int total from audit_logs where true
    ${f.q ? tx`and (actor_label ilike ${"%" + f.q + "%"} or data::text ilike ${"%" + f.q + "%"})` : tx``} ${f.entity ? tx`and entity = ${f.entity}` : tx``} ${f.from ? tx`and at >= ${f.from}::date` : tx``} ${f.to ? tx`and at < ${f.to}::date + 1` : tx``} order by at desc, id desc limit ${size} offset ${(page - 1) * size}`;
  const total = rows[0]?.total ?? 0;
  return { rows: rows as LogRow[], total, page, pages: Math.ceil(total / size), entities: (await tx<{ entity: string }[]>`select distinct entity from audit_logs order by 1`).map((r) => r.entity) };
});
export const listRules = (s: Session) => withUser(s, (tx) => tx<{ event: string; role: string }[]>`select event, role_key role from notification_rules where organization_id = ${s.orgId}`);
export type Mail = { id: string; recipient: string; template: string; subject: string; html: string; status: string; error: string | null; at: Date };
/** Hors production, aucun e-mail ne part : le lien d'accès reste consultable ici pour pouvoir tester. En production, il n'est jamais affiché. */
export const listOutbox = (s: Session) => withUser(s, async (tx) => (await tx<(Mail & { secret: string | null })[]>`select id, recipient, template, subject, html, secret_html secret, status, last_error error, created_at at from email_outbox order by created_at desc limit 200`)
  .map(({ secret, ...m }): Mail => (secret && env().APP_ENV === "development" ? { ...m, html: decrypt(secret, env().APP_SECRET) } : m)));
