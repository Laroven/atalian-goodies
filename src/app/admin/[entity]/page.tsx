import { Pencil, Plus, Trash2 } from "lucide-react";
import { notFound } from "next/navigation";
import { ActionButton, FormDialog, type FieldDef } from "@/components/admin/form-dialog";
import { DataTable } from "@/components/admin/data-table";
import { Badge, PageHeader } from "@/components/kit";
import { ENTITIES } from "@/domain/entities";
import { requireUser } from "@/server/auth/session";
import { listEntity } from "@/server/services/entities";
import { deleteEntityAction, entityAction } from "../actions";
export async function generateMetadata({ params }: PageProps<"/admin/[entity]">) { const k = (await params).entity; return { title: Object.hasOwn(ENTITIES, k) ? ENTITIES[k]!.title : "Introuvable" }; }
export default async function Page({ params }: PageProps<"/admin/[entity]">) {
  const key = (await params).entity, e = Object.hasOwn(ENTITIES, key) ? ENTITIES[key] : undefined;
  if (!e) notFound();
  const s = await requireUser(e.permission), { rows, refs } = await listEntity(s, key), cols = e.fields.filter((f) => f.list), activeCol = e.fields.find((f) => f.col === "is_active" || f.col === "is_authorized")?.col;
  const fields: FieldDef[] = e.fields.map((f) => ({ name: f.col, label: f.label, type: f.type, options: f.options ?? refs[f.col], optional: !f.required && f.type !== "check", half: f.half, hint: f.hint }));
  const show = (f: (typeof cols)[number], v: string | number | boolean | null) => f.type === "check" ? <Badge tone={v ? "ok" : "mute"}>{v ? "Oui" : "Non"}</Badge> : f.type === "select" ? ((f.options ?? refs[f.col])?.find(([x]) => x === v)?.[1] ?? <span className="text-grey">—</span>) : f.type === "euros" && v !== "" ? `${v} €` : (v === null || v === "" ? <span className="text-grey">—</span> : String(v));
  return (
    <><PageHeader title={e.title} intro={e.intro}><FormDialog label={`Ajouter ${e.one}`} icon={<Plus />} variant="default" size="default" title={`Ajouter ${e.one}`} fields={fields} values={Object.fromEntries(e.fields.map((f) => [f.col, f.def]))} hidden={{ entity: key, id: null }} action={entityAction} submit="Ajouter" success="Élément ajouté." /></PageHeader>
      <DataTable caption={e.title} empty="Aucun élément pour l'instant." filters={activeCol ? [{ key: "active", label: "Tous", options: [["1", "Actifs"], ["0", "Désactivés"]] }] : []} cols={[...cols.map((f) => ({ label: f.label, sort: f.type !== "check", right: f.type === "euros" || f.type === "number" })), { label: "Actions", hide: true, right: true }]}
        rows={rows.map((r) => ({ id: r.id, muted: activeCol ? !r[activeCol] : false, tags: { active: activeCol && r[activeCol] ? "1" : "0" }, search: cols.map((f) => (f.type === "select" ? (f.options ?? refs[f.col])?.find(([x]) => x === r[f.col])?.[1] : r[f.col]) ?? "").join(" "), sort: cols.map((f) => { const v = r[f.col]; return f.type === "select" ? ((f.options ?? refs[f.col])?.find(([x]) => x === v)?.[1] ?? "") : typeof v === "boolean" ? Number(v) : (v ?? ""); }),
          cells: [...cols.map((f, i) => i === 0 ? <span key={f.col} className="font-medium text-night">{show(f, r[f.col] ?? null)}</span> : <span key={f.col}>{show(f, r[f.col] ?? null)}</span>), <div key="a" className="flex justify-end gap-2"><FormDialog label="Modifier" srLabel={String(r[cols[0]!.col])} icon={<Pencil />} title={`Modifier ${String(r[cols[0]!.col])}`} fields={fields} values={r} hidden={{ entity: key, id: r.id }} action={entityAction} />{e.deletable && <ActionButton label="Supprimer" icon={<Trash2 />} variant="destructive" input={{ entity: key, id: r.id }} action={deleteEntityAction} confirm={{ title: "Supprimer cet élément ?", text: "Cette action est définitive." }} success="Élément supprimé." />}</div>] }))} /></>
  );
}
