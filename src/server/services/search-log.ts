import "server-only";
import { hmac } from "../auth/crypto";
import { withService } from "../db";
import { env } from "../env";
import type { Session } from "../auth/accounts";
import { notify } from "./notify";
import { getSetting } from "./settings";

/**
 * Enregistre une recherche SOUMISE restée sans résultat. Aucun identifiant utilisateur n'est conservé : une empreinte
 * renouvelée chaque jour sert uniquement à ne pas compter deux fois la même personne.
 */
export async function logEmptySearch(s: Session, raw: string) {
  const term = raw.trim().replace(/\s+/g, " ").slice(0, 80);
  // Adresses, numéros et identifiants saisis par erreur : jamais conservés.
  if (term.length < 2 || /@|\d{6,}/.test(term)) return;
  await withService(async (tx) => {
    const cfg = await getSetting(tx, s.orgId, "search");
    const [{ n }] = (await tx`select app.norm(${term}) n`) as unknown as [{ n: string }];
    if (!n) return;
    await tx`select pg_advisory_xact_lock(hashtext(${"gap:" + s.orgId}))`;
    let [gap] = await tx<{ id: string; label: string }[]>`select id, label from search_gaps where organization_id = ${s.orgId} and (normalized = ${n} or similarity(normalized, ${n}) >= ${cfg.similarity}) order by similarity(normalized, ${n}) desc limit 1`;
    gap ??= (await tx<{ id: string; label: string }[]>`insert into search_gaps (organization_id, label, normalized) values (${s.orgId}, ${term.toLowerCase()}, ${n}) returning id, label`)[0]!;
    const visitor = hmac(env().APP_SECRET, `${s.userId}:${new Date().toISOString().slice(0, 10)}`).slice(0, 24);
    const added = await tx`insert into search_events (organization_id, gap_id, term, normalized, region_id, visitor_hash) values (${s.orgId}, ${gap.id}, ${term}, ${n}, ${s.regionId}, ${visitor}) on conflict do nothing returning 1`;
    if (!added.length) return;
    const [g] = await tx<{ occurrences: number }[]>`update search_gaps set occurrences = occurrences + 1, last_seen_at = now(), status = case when status = 'resolved' then 'new' else status end where id = ${gap.id} returning occurrences`;
    if (g!.occurrences === cfg.alertThreshold) await notify(tx, { orgId: s.orgId, event: "search.no_result", key: gap.id, title: `Recherche sans résultat : « ${gap.label} »`, body: "Ce besoin n'est pas couvert par le catalogue.", link: "/admin/recherches", exceptUserId: s.userId });
    await tx`delete from search_events where organization_id = ${s.orgId} and created_at < now() - make_interval(days => ${cfg.retentionDays})`;
  });
}
