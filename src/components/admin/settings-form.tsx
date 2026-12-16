"use client";
import { settingAction } from "@/app/admin/actions";
import type { SettingKey } from "@/domain/settings";
import { useAction } from "@/lib/use-action";
import { Notice } from "../kit";
import { Button } from "../ui/button";
import { Fields, readFields, type FieldDef, type Value } from "./form-dialog";
/** `scale` convertit une saisie lisible (20 %) vers l'unité stockée (2000 points de base). */
export function SettingsForm({ name, fields, values, scale = {} }: { name: SettingKey; fields: FieldDef[]; values: Record<string, Value>; scale?: Record<string, number> }) {
  const a = useAction(settingAction, { success: "Paramètres enregistrés." });
  return <form noValidate onSubmit={(e) => { e.preventDefault(); const v = readFields(e.currentTarget, fields); for (const [k, m] of Object.entries(scale)) v[k] = Math.round(Number(String(v[k]).replace(",", ".")) * m * 1e6) / 1e6; a.run({ key: name, value: v }); }}><Fields fields={fields} values={values} prefix={`${name}-`} />{a.error && <Notice tone="bad" className="mt-4">{a.error}</Notice>}<Button type="submit" className="mt-5" disabled={a.pending}>{a.pending ? "Enregistrement…" : "Enregistrer"}</Button></form>;
}
