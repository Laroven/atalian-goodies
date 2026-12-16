import "server-only";
import { CONTENT, contentDefaults } from "@/domain/content";
import { DomainError } from "@/domain/errors";
import { parseSetting, SETTINGS, type SettingKey, type Settings } from "@/domain/settings";
import type { Session } from "../auth/accounts";
import { withService, withUser, type Actor, type Tx } from "../db";
import { audit } from "./audit";

export async function getSetting<K extends SettingKey>(tx: Tx, orgId: string, key: K): Promise<Settings[K]> {
  const [r] = await tx<{ value: unknown }[]>`select value from site_settings where organization_id = ${orgId} and key = ${key}`;
  return parseSetting(key, r?.value);
}
/** Contenus éditoriaux fusionnés avec leurs valeurs par défaut. */
export const loadContent = (a: Actor, ...keys: string[]) => withUser(a, async (tx) => {
  const rows = await tx<{ key: string; data: Record<string, string> }[]>`select key, data from content_blocks where organization_id = ${a.orgId} and key = any(${keys})`;
  return keys.map((k) => ({ ...contentDefaults(k), ...rows.find((r) => r.key === k)?.data }));
});

export const saveSetting = async (s: Session, key: SettingKey, value: unknown) => {
  const parsed = SETTINGS[key].safeParse(value);
  if (!parsed.success) throw new DomainError(parsed.error.issues[0]?.message ?? "Paramètre invalide.");
  await withUser(s, (tx) => tx`insert into site_settings (organization_id, key, value, updated_by) values (${s.orgId}, ${key}, ${tx.json(parsed.data)}, ${s.userId}) on conflict (organization_id, key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`);
  await withService((tx) => audit(tx, s, "settings.updated", "site_settings", key, parsed.data));
};
export const saveContent = async (s: Session, key: string, data: Record<string, string>) => {
  const block = CONTENT.find((b) => b.key === key);
  if (!block) throw new DomainError("Bloc de contenu inconnu.", "not_found");
  const clean = Object.fromEntries(block.fields.filter((f) => typeof data[f.key] === "string").map((f) => [f.key, data[f.key]!.trim().slice(0, 20000)]));
  await withUser(s, (tx) => tx`insert into content_blocks (organization_id, key, data, updated_by) values (${s.orgId}, ${key}, ${tx.json(clean)}, ${s.userId}) on conflict (organization_id, key) do update set data = content_blocks.data || excluded.data, updated_by = excluded.updated_by, updated_at = now()`);
  await withService((tx) => audit(tx, s, "content.updated", "content_block", key));
};
export const saveRules = async (s: Session, rules: { event: string; role: string }[]) => {
  await withUser(s, async (tx) => {
    await tx`delete from notification_rules where organization_id = ${s.orgId}`;
    for (const r of rules) await tx`insert into notification_rules (organization_id, event, role_key) values (${s.orgId}, ${r.event}, ${r.role})`;
  });
  await withService((tx) => audit(tx, s, "settings.notifications", "notification_rules", null, { regles: rules.length }));
};
