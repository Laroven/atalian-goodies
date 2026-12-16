import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../env";

/** Port de stockage privé. L'adaptateur local sera remplacé par Supabase Storage (compartiment privé) sans changer les appelants. */
export interface Storage { put(key: string, data: Buffer): Promise<void>; get(key: string): Promise<Buffer | null> }

/** Les visuels de démonstration versionnés (préfixe demo/) sont lus hors du dossier des fichiers utilisateurs. */
const locate = (key: string) => {
  const demo = key.startsWith("demo/");
  const root = path.resolve(/* turbopackIgnore: true */ process.cwd(), demo ? "storage" : env().STORAGE_DIR);
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) throw new Error("Chemin de stockage invalide");
  return full;
};
export const storage: Storage = {
  async put(key, data) {
    const f = locate(key);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, data, { flag: "wx", mode: 0o600 });
  },
  async get(key) {
    try { return await readFile(locate(key)); } catch { return null; }
  },
};
