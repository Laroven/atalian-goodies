import "server-only";
import { parseSetting, type SettingKey, type Settings } from "@/domain/settings";
import type { Tx } from "../db";

export async function getSetting<K extends SettingKey>(tx: Tx, orgId: string, key: K): Promise<Settings[K]> {
  const [r] = await tx<{ value: unknown }[]>`select value from site_settings where organization_id = ${orgId} and key = ${key}`;
  return parseSetting(key, r?.value);
}
export async function getContent<T>(tx: Tx, orgId: string, key: string, fallback: T): Promise<T> {
  const [r] = await tx<{ data: T }[]>`select data from content_blocks where organization_id = ${orgId} and key = ${key}`;
  return r ? { ...fallback, ...r.data } : fallback;
}
