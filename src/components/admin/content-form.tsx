"use client";
/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { useState } from "react";
import { LeaveGuard } from "./leave-guard";
import { contentAction } from "@/app/admin/actions";
import type { ContentBlock } from "@/domain/content";
import { mediaUrl } from "@/lib/media";
import { useAction } from "@/lib/use-action";
import { Field, Notice } from "../kit";
import { Button } from "../ui/button";
export function ContentForm({ block, values }: { block: ContentBlock; values: Record<string, string> }) {
  const [dirty, setDirty] = useState(false), a = useAction(contentAction, { success: "Contenu publié.", onDone: () => setDirty(false) });
  return (
    <form onChange={() => setDirty(true)} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), data: Record<string, string> = {}, files: Record<string, File | null> = {}; for (const x of block.fields) { const v = f.get(x.key); if (x.type === "image") files[x.key] = v instanceof File && v.size ? v : null; else data[x.key] = x.type === "toggle" ? (v ? "oui" : "non") : String(v ?? ""); } a.run({ key: block.key, data, files }); }} className="space-y-4">
      <LeaveGuard dirty={dirty && !a.pending} />
      {block.fields.map((x) => { const id = `${block.key}.${x.key}`, v = values[x.key] ?? ""; return x.type === "toggle" ? <label key={x.key} className="flex items-center gap-3 font-medium"><input type="checkbox" name={x.key} defaultChecked={v === "oui"} className="size-[1.1rem] accent-orange-deep" />{x.label}</label> : <Field key={x.key} label={x.label} name={id} hint={x.type === "image" ? "PNG, JPG ou WebP. Laissez vide pour garder le visuel actuel." : undefined}>{x.type === "image" ? <div className="flex items-center gap-4">{v && <img src={mediaUrl(v, 480)} alt="" className="h-20 w-36 rounded-lg bg-surface object-cover" />}<input id={id} name={x.key} type="file" accept="image/png,image/jpeg,image/webp" className="field h-auto py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-surface file:px-3 file:py-1.5 file:font-medium" /></div> : x.type === "long" ? <textarea id={id} name={x.key} rows={x.key === "body" ? 14 : 3} defaultValue={v} className="field" /> : <input id={id} name={x.key} defaultValue={v} className="field" />}</Field>; })}
      {a.error && <Notice tone="bad">{a.error}</Notice>}<Button type="submit" disabled={a.pending || !dirty}>{a.pending ? "Publication…" : "Publier"}</Button></form>
  );
}
