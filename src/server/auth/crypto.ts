import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const N = 32768, R = 8, P = 1, LEN = 64;
const derive = (password: string, salt: Buffer, o: ScryptOptions) =>
  new Promise<Buffer>((ok, ko) => scrypt(password.normalize("NFKC"), salt, LEN, { ...o, maxmem: 128 * 1024 * 1024 }, (e, k) => (e ? ko(e) : ok(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${(await derive(password, salt, { N, r: R, p: P })).toString("base64")}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [, n, r, p, salt, hash] = stored.split("$");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  return timingSafeEqual(expected, await derive(password, Buffer.from(salt, "base64"), { N: Number(n), r: Number(r), p: Number(p) }));
}

export const newToken = () => randomBytes(32).toString("base64url");
export const sha256 = (v: string | Buffer) => createHash("sha256").update(v).digest("hex");
export const hmac = (secret: string, v: string) => createHmac("sha256", secret).update(v).digest("base64url");
export const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const key = (secret: string) => createHash("sha256").update(`mfa:${secret}`).digest();
export function encrypt(plain: string, secret: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(secret), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function decrypt(data: string, secret: string) {
  const b = Buffer.from(data, "base64"), d = createDecipheriv("aes-256-gcm", key(secret), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

/* TOTP — RFC 6238 (SHA-1, 30 s, 6 chiffres), compatible avec les applications d'authentification courantes. */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const newTotpSecret = () => Array.from(randomBytes(32), (b) => B32[b % 32]).join("");
function base32(s: string) {
  let bits = "";
  for (const c of s) bits += B32.indexOf(c).toString(2).padStart(5, "0");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}
export function totp(secret: string, counter: number) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", base32(secret)).update(msg).digest(), o = h[19]! & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** Renvoie le compteur accepté (±1 pas) ou null ; un compteur déjà utilisé est refusé (anti-rejeu). */
export function checkTotp(secret: string, code: string, lastCounter: number | null, now = Date.now()) {
  const current = Math.floor(now / 30000);
  for (const c of [current, current - 1, current + 1]) if (safeEqual(totp(secret, c), code) && c > (lastCounter ?? -1)) return c;
  return null;
}
