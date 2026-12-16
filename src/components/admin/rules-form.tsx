"use client";
import { useState } from "react";
import { rulesAction } from "@/app/admin/actions";
import { EVENTS } from "@/domain/labels";
import { useAction } from "@/lib/use-action";
import { Notice } from "../kit";
import { Button } from "../ui/button";
export function RulesForm({ roles, rules }: { roles: { key: string; name: string }[]; rules: string[] }) {
  const [on, setOn] = useState(new Set(rules)), a = useAction(rulesAction, { success: "Règles enregistrées." });
  return (
    <div><div className="overflow-x-auto" role="region" aria-label="Règles de notification" tabIndex={0}><table className="w-full text-sm"><thead><tr className="border-b border-line"><th className="th pl-0 align-bottom">Événement</th>{roles.map((r) => <th key={r.key} className="px-2 py-2.5 align-bottom font-medium text-grey"><span className="block w-24 text-center leading-snug">{r.name.replace("Fanystyle — ", "Fany. ")}</span></th>)}</tr></thead><tbody className="divide-y divide-line">{Object.entries(EVENTS).map(([e, label]) => <tr key={e}><th scope="row" className="py-2.5 pr-4 text-left font-medium whitespace-nowrap">{label}</th>{roles.map((r) => { const k = `${e}|${r.key}`; return <td key={r.key} className="text-center"><input type="checkbox" aria-label={`${label} : ${r.name}`} checked={on.has(k)} onChange={(x) => { const n = new Set(on); if (x.target.checked) n.add(k); else n.delete(k); setOn(n); }} className="size-[1.1rem] accent-orange-deep" /></td>; })}</tr>)}</tbody></table></div>
      {a.error && <Notice tone="bad" className="mt-4">{a.error}</Notice>}<Button className="mt-5" disabled={a.pending} onClick={() => a.run([...on].map((k) => { const [event, role] = k.split("|") as [string, string]; return { event, role }; }))}>{a.pending ? "Enregistrement…" : "Enregistrer les règles"}</Button></div>
  );
}
