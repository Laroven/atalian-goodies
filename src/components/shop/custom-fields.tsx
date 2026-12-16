"use client";
import { Field } from "../kit";

export const readCustom = (f: FormData) => ({ customization: { title: String(f.get("title") ?? ""), message: String(f.get("message") ?? ""), instructions: String(f.get("instructions") ?? "") }, file: (f.get("file") as File)?.size ? (f.get("file") as File) : null });
export function CustomFields({ value, errors }: { value?: { title: string; message: string; instructions: string }; errors: Record<string, string> }) {
  const e = (k: string) => errors[`customization.${k}`];
  return (
    <div className="space-y-4">
      <Field label="Titre de la demande" name="title" error={e("title")} hint="Exemple : forum emploi de Lyon, mars"><input id="title" name="title" maxLength={120} defaultValue={value?.title} aria-invalid={!!e("title")} className="field" /></Field>
      <Field label="Message à faire figurer" name="message" error={e("message")}><textarea id="message" name="message" maxLength={1000} defaultValue={value?.message} aria-invalid={!!e("message")} className="field" /></Field>
      <Field label="Consignes pour le graphisme" name="instructions" optional error={e("instructions")}><textarea id="instructions" name="instructions" maxLength={1500} defaultValue={value?.instructions} className="field" /></Field>
      <Field label="Fichier" name="file" optional hint="PDF, PNG, JPG ou WebP, 20 Mo maximum."><input id="file" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="field h-auto py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-surface file:px-3 file:py-1.5 file:font-medium" /></Field>
    </div>
  );
}
