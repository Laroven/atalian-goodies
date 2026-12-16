"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { cn } from "cn";
import type { Result } from "@/server/action";
import { useAction } from "@/lib/use-action";
import { Field, Notice } from "../kit";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";

export type FieldDef = { name: string; label: string; type?: "text" | "long" | "number" | "euros" | "date" | "email" | "url" | "select" | "check" | "file"; options?: [string, string][]; hint?: string; optional?: boolean; half?: boolean; placeholder?: string };
export type Value = string | number | boolean | null | undefined;
// Les formulaires sont pilotés par configuration : la saisie est intégralement revalidée côté serveur par le schéma de chaque action.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyAction = (input: any) => Promise<Result<any>>;
type Btn = React.ComponentProps<typeof Button>;

export function Fields({ fields, values = {}, errors = {}, prefix = "" }: { fields: FieldDef[]; values?: Record<string, Value>; errors?: Record<string, string>; prefix?: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => {
        const id = prefix + f.name, v = values[f.name], e = errors[f.name], p = { id, name: f.name, "aria-invalid": !!e, "aria-describedby": e ? `${id}-error` : undefined, className: "field", placeholder: f.placeholder };
        if (f.type === "check") return <label key={f.name} className={cn("flex items-start gap-3 py-1", f.half ? "" : "sm:col-span-2")}><input type="checkbox" name={f.name} defaultChecked={!!v} className="mt-0.5 size-[1.1rem] accent-orange-deep" /><span><span className="font-medium">{f.label}</span>{f.hint && <span className="block text-[.8125rem] text-grey">{f.hint}</span>}</span></label>;
        return <Field key={f.name} label={f.label} name={id} error={e} hint={f.hint} optional={f.optional} className={f.half ? "" : "sm:col-span-2"}>
          {f.type === "long" ? <textarea {...p} rows={4} defaultValue={String(v ?? "")} /> : f.type === "select" ? <select {...p} defaultValue={String(v ?? "")}>{(f.optional || v == null || v === "") && <option value="">{f.optional ? "Aucun" : "Choisir"}</option>}{f.options?.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>
            : f.type === "file" ? <input {...p} type="file" className="field h-auto py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-surface file:px-3 file:py-1.5 file:font-medium" /> : <input {...p} type={f.type === "date" || f.type === "email" || f.type === "url" ? f.type : "text"} inputMode={f.type === "number" ? "numeric" : f.type === "euros" ? "decimal" : undefined} defaultValue={String(v ?? "")} />}</Field>;
      })}
    </div>
  );
}
export const readFields = (form: HTMLFormElement, fields: FieldDef[]) => {
  const d = new FormData(form);
  return Object.fromEntries(fields.map((f) => { const v = d.get(f.name); return [f.name, f.type === "check" ? v !== null : f.type === "file" ? ((v as File)?.size ? v : null) : f.type === "number" ? (String(v).trim() === "" ? (f.optional ? "" : NaN) : Number(v)) : String(v ?? "")]; }));
};
export function FormDialog({ label, icon, variant = "outline", size = "sm", title, description, fields, values, hidden, action, submit = "Enregistrer", success = "Enregistré.", notice, go, srLabel }: { label: string; icon?: ReactNode; variant?: Btn["variant"]; size?: Btn["size"]; title: string; description?: string; fields: FieldDef[]; values?: Record<string, Value>; hidden?: Record<string, unknown>; action: AnyAction; submit?: string; success?: string; notice?: string; go?: string; srLabel?: string }) {
  const [open, setOpen] = useState(false), router = useRouter();
  const a = useAction(action, { success, onDone: (r) => { setOpen(false); if (go && r && typeof r === "object" && "id" in r) router.push(`${go}/${(r as { id: string }).id}`); } });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant={variant} size={size} />}>{icon}{label}{srLabel && <span className="sr-only"> {srLabel}</span>}</DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogTitle className="text-lg font-bold">{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}
        <form noValidate onSubmit={(e) => { e.preventDefault(); a.run({ ...hidden, ...readFields(e.currentTarget, fields) }); }}>
          {notice && <Notice tone="warn" className="mb-4">{notice}</Notice>}<Fields fields={fields} values={values} errors={a.fields} prefix="dlg-" />
          {a.error && !Object.keys(a.fields).some((k) => fields.some((f) => f.name === k)) && <Notice tone="bad" className="mt-4">{a.error}</Notice>}
          <div className="mt-6 flex justify-end gap-3"><Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button type="submit" disabled={a.pending}>{a.pending ? "Enregistrement…" : submit}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
/** Action directe, avec confirmation lorsque `confirm` est fourni. */
export function ActionButton({ label, icon, input, action, confirm, success, variant = "outline", size = "sm", go }: { label: string; icon?: ReactNode; input: unknown; action: AnyAction; confirm?: { title: string; text: string }; success?: string; variant?: Btn["variant"]; size?: Btn["size"]; go?: string }) {
  const [open, setOpen] = useState(false), router = useRouter(), a = useAction(action, { success, onDone: (r) => { setOpen(false); if (go) router.push(r && typeof r === "object" && "id" in r ? `${go}/${(r as { id: string }).id}` : go); } });
  if (!confirm) return <Button variant={variant} size={size} disabled={a.pending} onClick={() => a.run(input)}>{icon}{a.pending ? "En cours…" : label}</Button>;
  return (
    <Dialog open={open} onOpenChange={setOpen}><DialogTrigger render={<Button variant={variant} size={size} />}>{icon}{label}</DialogTrigger>
      <DialogContent><DialogTitle className="text-lg font-bold">{confirm.title}</DialogTitle><DialogDescription>{confirm.text}</DialogDescription>{a.error && <Notice tone="bad">{a.error}</Notice>}<div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setOpen(false)}>Retour</Button><Button variant={variant === "destructive" ? "destructive" : "default"} disabled={a.pending} onClick={() => a.run(input)}>{a.pending ? "En cours…" : label}</Button></div></DialogContent></Dialog>
  );
}
