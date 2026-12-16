import "server-only";
import { DomainError } from "@/domain/errors";
import { sha256 } from "../auth/crypto";
import { withService } from "../db";

/** Fenêtre glissante en base : partagée entre instances, sans service externe. */
export async function rateLimit(bucket: string, key: string, max: number, minutes: number, message = "Trop de tentatives. Réessayez dans quelques minutes.") {
  const k = sha256(key);
  const blocked = await withService(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${bucket + k}))`;
    const [r] = await tx<{ n: number }[]>`select count(*)::int n from rate_events where bucket = ${bucket} and key_hash = ${k} and at > now() - make_interval(mins => ${minutes})`;
    if (r!.n >= max) return true;
    await tx`insert into rate_events (bucket, key_hash) values (${bucket}, ${k})`;
    return false;
  });
  if (blocked) throw new DomainError(message, "rate_limited");
}
export const clearRate = (bucket: string, key: string) =>
  withService((tx) => tx`delete from rate_events where bucket = ${bucket} and key_hash = ${sha256(key)}`);
