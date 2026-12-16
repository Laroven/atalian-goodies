"use client";
import { useState } from "react";
import { rseAction } from "@/app/admin/actions";
import { useAction } from "@/lib/use-action";
import type { AdminProductDetail } from "@/server/services/products";
import { Notice } from "../kit";
import { Button } from "../ui/button";
import { Fields, readFields, type FieldDef } from "./form-dialog";
const FIELDS: FieldDef[] = [{ name: "materials", label: "Matières principales" }, { name: "recycled", label: "Part recyclée (%)", half: true, optional: true, hint: "À laisser vide si elle n'est pas prouvée." }, { name: "origin", label: "Pays ou région d'origine", half: true, optional: true }, { name: "recycledNote", label: "Justification de la part recyclée", type: "long", optional: true }, { name: "packaging", label: "Emballage", optional: true }, { name: "durability", label: "Durabilité et fin de vie", optional: true }, { name: "note", label: "Note interne de vérification", type: "long", optional: true }];
export function RseForm({ p, criteria }: { p: AdminProductDetail; criteria: { id: string; label: string; description: string | null }[] }) {
  const [picked, setPicked] = useState(new Set(p.criteria)), a = useAction(rseAction, { success: "Dossier RSE enregistré." });
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); a.run({ productId: p.id, criteria: [...picked], ...readFields(e.currentTarget, FIELDS) } as Parameters<typeof a.run>[0]); }}>
      {p.status === "approved" && <Notice tone="warn" className="mb-5">Modifier ce dossier retire le produit du catalogue jusqu&apos;à une nouvelle vérification.</Notice>}
      <Fields fields={FIELDS} values={{ ...p.rse, recycled: p.rse?.recycled ?? "" }} errors={a.fields} />
      <fieldset className="mt-5"><legend className="mb-2 text-sm font-semibold">Critères affichés au catalogue</legend><div className="grid gap-2 sm:grid-cols-2">{criteria.map((c) => <label key={c.id} className="flex items-start gap-3 rounded-lg border border-line p-3 has-checked:border-leaf-deep has-checked:bg-leaf-tint"><input type="checkbox" checked={picked.has(c.id)} onChange={(e) => { const n = new Set(picked); if (e.target.checked) n.add(c.id); else n.delete(c.id); setPicked(n); }} className="mt-0.5 size-[1.1rem] accent-leaf-deep" /><span><span className="font-medium">{c.label}</span>{c.description && <span className="block text-sm text-grey">{c.description}</span>}</span></label>)}</div></fieldset>
      {a.error && !Object.keys(a.fields).length && <Notice tone="bad" className="mt-4">{a.error}</Notice>}<Button type="submit" className="mt-6" disabled={a.pending}>{a.pending ? "Enregistrement…" : "Enregistrer le dossier RSE"}</Button>
    </form>
  );
}
