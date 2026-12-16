"use client";
import { useState } from "react";
import { roleAction } from "@/app/admin/actions";
import { CLIENT_ONLY, PERMISSIONS, PROVIDER_ONLY, type Permission } from "@/domain/permissions";
import { useAction } from "@/lib/use-action";
import { Notice } from "../kit";
import { Button } from "../ui/button";
export function RoleForm({ role, editable }: { role: { id: string; side: string; permissions: string[] }; editable: boolean }) {
  const [on, setOn] = useState(new Set(role.permissions)), a = useAction(roleAction, { success: "Droits mis à jour." }), groups = Object.groupBy(Object.entries(PERMISSIONS), ([, v]) => v[1]), dirty = on.size !== role.permissions.length || role.permissions.some((p) => !on.has(p));
  return (
    <div><div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">{Object.entries(groups).map(([g, ps]) => <fieldset key={g} disabled={!editable}><legend className="mb-1.5 text-sm font-semibold">{g}</legend>{ps!.map(([k, v]) => { const locked = (role.side === "client" ? PROVIDER_ONLY : CLIENT_ONLY).includes(k as Permission); return <label key={k} className="flex items-start gap-2.5 py-1 text-[.9375rem] has-disabled:text-grey"><input type="checkbox" disabled={locked} checked={on.has(k)} onChange={(e) => { const n = new Set(on); if (e.target.checked) n.add(k); else n.delete(k); setOn(n); }} className="mt-1 size-4 accent-orange-deep" />{v[0]}</label>; })}</fieldset>)}</div>
      {a.error && <Notice tone="bad" className="mt-4">{a.error}</Notice>}{editable && <Button className="mt-5" disabled={a.pending || !dirty} onClick={() => a.run({ roleId: role.id, permissions: [...on] as Permission[] })}>{a.pending ? "Enregistrement…" : "Enregistrer les droits"}</Button>}</div>
  );
}
