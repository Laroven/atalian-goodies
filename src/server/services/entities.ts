import "server-only";
import { DomainError } from "@/domain/errors";
import { ENTITIES, type Entity } from "@/domain/entities";
import { centsToInput, parseEuros } from "@/domain/money";
import type { Session } from "../auth/accounts";
import { withService, withUser } from "../db";
import { audit } from "./audit";

const entity = (s: Session, key: string): Entity => {
  const e = Object.hasOwn(ENTITIES, key) ? ENTITIES[key] : undefined;
  if (!e) throw new DomainError("Référentiel inconnu.", "not_found");
  if (!s.permissions.has(e.permission)) throw new DomainError("Vous n'avez pas les droits nécessaires.", "forbidden");
  return e;
};
export type EntityRow = Record<string, string | number | boolean | null> & { id: string };
/** Lecture et écriture sous RLS : les politiques de la base revérifient l'organisation et le droit. */
export const listEntity = (s: Session, key: string) => withUser(s, async (tx) => {
  const e = entity(s, key), rows = await tx<EntityRow[]>`select ${tx(["id", ...e.fields.map((f) => f.col)])} from ${tx(e.table)} where organization_id = ${s.orgId} order by ${tx(e.order)} limit 2000`;
  const refs: Record<string, [string, string][]> = {};
  for (const f of e.fields) if (f.ref) refs[f.col] = (await tx<{ id: string; label: string }[]>`select id, ${tx(f.ref.label)} label from ${tx(f.ref.table)} where organization_id = ${s.orgId} order by 2`).map((r) => [r.id, r.label]);
  return { rows: rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, e.fields.find((f) => f.col === k)?.type === "euros" && typeof v === "number" ? centsToInput(v) : v])) as EntityRow), refs };
});
export const saveEntity = async (s: Session, key: string, id: string | null, input: Record<string, unknown>) => {
  const e = entity(s, key), row: Record<string, string | number | boolean | null> = {};
  for (const f of e.fields) {
    const raw = input[f.col], text = typeof raw === "string" ? raw.trim() : raw == null || Number.isNaN(raw) ? "" : String(raw);
    if (f.type === "check") { row[f.col] = raw === true; continue; }
    if (!text) { if (f.required) throw new DomainError(`« ${f.label} » est obligatoire.`); row[f.col] = f.type === "number" ? 0 : ["line1", "postal_code", "city"].includes(f.col) ? "" : null; continue; }
    if (text.length > 1000) throw new DomainError(`« ${f.label} » est trop long.`);
    if (f.type === "number") { const n = Number(text); if (!Number.isInteger(n) || n < 0 || n > 1e6) throw new DomainError(`« ${f.label} » : nombre entier attendu.`); row[f.col] = n; }
    else if (f.type === "euros") { const c = parseEuros(text); if (c === null || c < 0) throw new DomainError(`« ${f.label} » : montant invalide (ex. 12,50).`); row[f.col] = c; }
    else if (f.options && !f.options.some(([v]) => v === text)) throw new DomainError(`« ${f.label} » : valeur inconnue.`);
    else row[f.col] = text;
  }
  if (id && row.parent_id === id) throw new DomainError("Une catégorie ne peut pas être sa propre parente.");
  const saved = await withUser(s, async (tx) => {
    for (const f of e.fields) if (f.ref && row[f.col] && !(await tx`select 1 from ${tx(f.ref.table)} where id = ${row[f.col]!} and organization_id = ${s.orgId}`).length) throw new DomainError(`« ${f.label} » : élément introuvable.`);
    if (e.slug && !id) row.slug = String(row.name).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (row.is_default === true) await tx`update ${tx(e.table)} set is_default = false where organization_id = ${s.orgId} and is_default`;
    const r = id ? await tx<{ id: string }[]>`update ${tx(e.table)} set ${tx(row)} where id = ${id} and organization_id = ${s.orgId} returning id` : await tx<{ id: string }[]>`insert into ${tx(e.table)} ${tx({ ...row, organization_id: s.orgId })} returning id`;
    if (!r[0]) throw new DomainError("Élément introuvable.", "not_found");
    return r[0].id;
  });
  await withService((tx) => audit(tx, s, id ? "reference.updated" : "reference.created", e.table, saved, row));
};
export const deleteEntity = async (s: Session, key: string, id: string) => {
  const e = entity(s, key);
  if (!e.deletable) throw new DomainError("Désactivez cet élément plutôt que de le supprimer.");
  await withUser(s, (tx) => tx`delete from ${tx(e.table)} where id = ${id} and organization_id = ${s.orgId}`);
  await withService((tx) => audit(tx, s, "reference.deleted", e.table, id));
};
