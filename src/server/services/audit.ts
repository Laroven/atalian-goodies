import "server-only";
import type { Tx } from "../db";

export type Author = { userId: string | null; orgId: string | null; name: string };
/** À appeler dans la transaction de l'action journalisée : l'une n'existe pas sans l'autre. */
export async function audit(tx: Tx, who: Author, action: string, entity: string, entityId: string | null, data: Record<string, unknown> = {}) {
  await tx`insert into audit_logs (organization_id, actor_id, actor_label, action, entity, entity_id, data)
    values (${who.orgId}, ${who.userId}, ${who.name}, ${action}, ${entity}, ${entityId}, ${tx.json(data as never)})`;
}
