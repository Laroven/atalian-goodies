"use client";
import { useRef, useState } from "react";
import { passwordAction, preferencesAction } from "@/app/(boutique)/actions";
import { useAction } from "@/lib/use-action";
import { Field, fieldProps } from "../kit";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";

export function PasswordForm() {
  const form = useRef<HTMLFormElement>(null), a = useAction(passwordAction, { success: "Mot de passe modifié. Vos autres sessions ont été fermées.", onDone: () => form.current?.reset() });
  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); a.run({ current: String(f.get("current")), next: String(f.get("next")), confirm: String(f.get("confirm")) }); }} className="space-y-4">
      {([["current", "Mot de passe actuel", "current-password"], ["next", "Nouveau mot de passe", "new-password"], ["confirm", "Confirmation", "new-password"]] as const).map(([k, l, ac]) => <Field key={k} label={l} name={k} error={a.fields[k]} hint={k === "next" ? "12 caractères minimum, avec majuscule, minuscule et chiffre." : undefined}><input {...fieldProps(k, a.fields[k])} type="password" autoComplete={ac} /></Field>)}
      <Button type="submit" disabled={a.pending}>{a.pending ? "Modification…" : "Modifier le mot de passe"}</Button>
    </form>
  );
}
export function Preferences({ events }: { events: { type: string; label: string; inApp: boolean; email: boolean }[] }) {
  const [v, set] = useState(events), a = useAction(preferencesAction, { success: "Préférences enregistrées." });
  const put = (i: number, k: "inApp" | "email", on: boolean) => set(v.map((e, j) => (j === i ? { ...e, [k]: on } : e)));
  return (
    <form onSubmit={(e) => { e.preventDefault(); a.run(v.map(({ type, inApp, email }) => ({ type, inApp, email }))); }}>
      <table className="w-full"><thead><tr className="border-b border-line text-sm text-grey"><th className="pb-2 text-left font-medium">Événement</th><th className="w-24 pb-2 font-medium">Plateforme</th><th className="w-20 pb-2 font-medium">E-mail</th></tr></thead>
        <tbody className="divide-y divide-line">{v.map((e, i) => <tr key={e.type}><td className="py-3 pr-3">{e.label}</td>{(["inApp", "email"] as const).map((k) => <td key={k} className="text-center"><Switch checked={e[k]} onCheckedChange={(on) => put(i, k, on)} aria-label={`${e.label}, ${k === "inApp" ? "sur la plateforme" : "par e-mail"}`} /></td>)}</tr>)}</tbody></table>
      <Button type="submit" variant="outline" className="mt-5" disabled={a.pending}>{a.pending ? "Enregistrement…" : "Enregistrer les préférences"}</Button>
    </form>
  );
}
