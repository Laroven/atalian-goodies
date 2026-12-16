import "server-only";
import { parseSetting, type SettingKey, type Settings } from "@/domain/settings";
import { contentDefaults } from "@/domain/content";
import { withUser, type Actor, type Tx } from "../db";

export async function getSetting<K extends SettingKey>(tx: Tx, orgId: string, key: K): Promise<Settings[K]> {
  const [r] = await tx<{ value: unknown }[]>`select value from site_settings where organization_id = ${orgId} and key = ${key}`;
  return parseSetting(key, r?.value);
}
/** Contenus éditoriaux fusionnés avec leurs valeurs par défaut. */
export const loadContent = (a: Actor, ...keys: string[]) => withUser(a, async (tx) => {
  const rows = await tx<{ key: string; data: Record<string, string> }[]>`select key, data from content_blocks where organization_id = ${a.orgId} and key = any(${keys})`;
  return keys.map((k) => ({ ...contentDefaults(k), ...rows.find((r) => r.key === k)?.data }));
});
