import "server-only";
import { randomUUID } from "node:crypto";
import { DomainError } from "@/domain/errors";
import { storage } from "../adapters/storage";
import { hmac, safeEqual, sha256 } from "../auth/crypto";
import type { Session } from "../auth/accounts";
import { withService, withUser } from "../db";
import { env } from "../env";
import { rateLimit } from "./rate-limit";

export const MAX_FILE = 20 * 1024 * 1024;
type Kind = "artwork" | "request" | "product_document" | "invoice" | "product_image";

/** Type réel déduit des premiers octets : l'extension et le type annoncés par le navigateur ne sont pas fiables. */
export function sniff(b: Buffer): { mime: string; ext: string } | null {
  const hex = b.subarray(0, 12).toString("hex");
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  if (hex.startsWith("89504e470d0a1a0a")) return { mime: "image/png", ext: "png" };
  if (hex.startsWith("ffd8ff")) return { mime: "image/jpeg", ext: "jpg" };
  if (hex.startsWith("52494646") && b.subarray(8, 12).toString("latin1") === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}
/** Les noms PDF peuvent être encodés (#61 = a) : ils sont décodés avant recherche.
 * Contrôle heuristique des PDF actifs. Ne remplace pas un antivirus (voir docs/SECURITY.md). */
const suspicious = (b: Buffer, mime: string) => mime === "application/pdf" && /\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction)\b/.test(b.toString("latin1").replace(/#([0-9a-f]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16))));

export async function saveUpload(s: Session, file: File, kind: Kind): Promise<string> {
  if (!file.size) throw new DomainError("Le fichier est vide.");
  if (file.size > MAX_FILE) throw new DomainError("Fichier trop volumineux (20 Mo maximum).");
  await rateLimit("upload", s.userId, 40, 60, "Trop de fichiers envoyés. Réessayez plus tard.");
  const data = Buffer.from(await file.arrayBuffer()), type = sniff(data);
  if (!type) throw new DomainError("Format non accepté. Formats autorisés : PDF, PNG, JPG, WebP.");
  if (kind === "product_image" && type.ext === "pdf") throw new DomainError("Une image est attendue (PNG, JPG ou WebP).");
  const quarantined = suspicious(data, type.mime), id = randomUUID(), key = `${s.orgId}/${kind}/${id}.${type.ext}`;
  await storage.put(key, data);
  const name = file.name.normalize("NFC").replace(/[^\p{L}\p{N} ._()-]/gu, "_").slice(-120) || `fichier.${type.ext}`;
  await withService((tx) => tx`insert into files (id, organization_id, kind, storage_path, original_name, mime, size_bytes, sha256, scan_status, uploaded_by)
    values (${id}, ${s.orgId}, ${kind}, ${key}, ${name}, ${type.mime}, ${data.length}, ${sha256(data)}, ${quarantined ? "quarantined" : "unscanned"}, ${s.userId})`);
  if (quarantined) throw new DomainError("Ce PDF contient des éléments actifs et a été mis en quarantaine. Exportez-le en PDF standard (sans script ni pièce jointe).");
  return id;
}

/* Liens temporaires : signature liée au fichier, à l'utilisateur et à l'expiration. La session reste exigée à l'ouverture. */
const payload = (id: string, userId: string, exp: number) => `file:${id}:${userId}:${exp}`;
export function fileUrl(id: string, userId: string, minutes = 15) {
  const exp = Math.floor(Date.now() / 1000) + minutes * 60;
  return `/api/files/${id}?exp=${exp}&sig=${hmac(env().APP_SECRET, payload(id, userId, exp))}`;
}
export async function openFile(s: Session, id: string, exp: number, sig: string) {
  if (!Number.isInteger(exp) || exp < Date.now() / 1000 || !safeEqual(sig, hmac(env().APP_SECRET, payload(id, s.userId, exp)))) return null;
  const [f] = await withUser(s, (tx) => tx<{ storage_path: string; mime: string; original_name: string }[]>`
    select storage_path, mime, original_name from files where id = ${id} and scan_status <> 'quarantined'`);
  const data = f && (await storage.get(f.storage_path));
  return data ? { data, mime: f.mime, name: f.original_name } : null;
}
