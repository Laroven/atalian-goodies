import "server-only";
import type { Tx } from "../db";
import { sendMail } from "./mail";

type Event = {
  orgId: string; event: string; key: string; title: string; body: string; link: string;
  userIds?: string[];           // destinataires directs (l'intéressé)
  regionId?: string | null;     // restreint les responsables régionaux à leur périmètre
  exceptUserId?: string | null; // ne pas notifier l'auteur de l'action
};
/** Diffuse un événement aux intéressés et aux rôles configurés, selon les préférences de chacun. */
export async function notify(tx: Tx, e: Event) {
  const targets = await tx<{ id: string; email: string; in_app: boolean; mail: boolean }[]>`
    select distinct on (p.id) p.id, p.email, coalesce(np.in_app, true) in_app, coalesce(np.email, true) mail
    from profiles p join memberships m on m.user_id = p.id and m.organization_id = ${e.orgId} join roles r on r.id = m.role_id
    left join notification_preferences np on np.user_id = p.id and np.type = ${e.event}
    where p.status = 'active' and (p.id = any(${e.userIds ?? []}::uuid[])
      or (exists (select 1 from notification_rules nr where nr.organization_id = ${e.orgId} and nr.event = ${e.event} and nr.role_key = r.key)
          and (r.key <> 'responsable_regional' or m.region_id = ${e.regionId ?? null})))`;
  for (const t of targets) {
    if (t.id === e.exceptUserId) continue;
    if (t.in_app) await tx`insert into notifications (organization_id, user_id, type, title, body, link) values (${e.orgId}, ${t.id}, ${e.event}, ${e.title}, ${e.body}, ${e.link})`;
    if (t.mail) await sendMail(tx, { orgId: e.orgId, to: t.email, template: e.event, dedupeKey: `${e.event}:${e.key}:${t.id}`, subject: e.title, title: e.title, body: e.body, cta: { label: "Ouvrir la plateforme", href: e.link } });
  }
}
