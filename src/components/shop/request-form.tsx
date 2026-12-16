"use client";
import { useRef } from "react";
import { requestAction } from "@/app/(boutique)/actions";
import { useAction } from "@/lib/use-action";
import { Field, fieldProps, Notice } from "../kit";
import { Button } from "../ui/button";

export function RequestForm({ kind, products, initialTitle }: { kind: "missing_product" | "customization"; products?: { id: string; name: string }[]; initialTitle?: string }) {
  const form = useRef<HTMLFormElement>(null), custom = kind === "customization";
  const { run, pending, fields, error } = useAction(requestAction, { success: "Demande envoyée. Vous serez prévenu de son avancement.", onDone: () => form.current?.reset() });
  const e = (k: string) => fields[`data.${k}`];
  const submit = (ev: React.SubmitEvent<HTMLFormElement>) => {
    ev.preventDefault(); const f = new FormData(ev.currentTarget), g = (k: string) => String(f.get(k) ?? "");
    run({ data: { kind, title: g("title"), description: g("description"), quantity: g("quantity") as "", wantedAt: g("wantedAt"), link: g("link"), productId: g("productId") }, file: (f.get("file") as File)?.size ? (f.get("file") as File) : null });
  };
  return (
    <form ref={form} onSubmit={submit} noValidate className="panel space-y-5 p-5 sm:p-7">
      <Field label={custom ? "Titre de la demande" : "Produit recherché"} name="title" error={e("title")} hint={custom ? "Exemple : kakémono pour un salon régional" : "Exemple : lampe torche rechargeable"}><input {...fieldProps("title", e("title"))} defaultValue={initialTitle} maxLength={120} /></Field>
      {custom && products && <Field label="Article à personnaliser" name="productId" optional><select id="productId" name="productId" className="field"><option value="">Aucun article en particulier</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
      <Field label={custom ? "Votre besoin" : "Description et usage"} name="description" error={e("description")} hint={custom ? "Message à faire figurer, format, contexte et lieu d'utilisation." : "À quoi servira ce produit, pour quelle équipe ou quel événement ?"}><textarea {...fieldProps("description", e("description"))} rows={5} maxLength={2000} /></Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Quantité estimée" name="quantity" optional error={e("quantity")}><input {...fieldProps("quantity", e("quantity"))} inputMode="numeric" /></Field>
        <Field label="Date souhaitée" name="wantedAt" optional error={e("wantedAt")}><input {...fieldProps("wantedAt", e("wantedAt"))} type="date" /></Field>
      </div>
      {!custom && <Field label="Lien d'exemple" name="link" optional error={e("link")}><input {...fieldProps("link", e("link"))} type="url" placeholder="https://" /></Field>}
      <Field label={custom ? "Fichier ou visuel" : "Image ou document"} name="file" optional hint="PDF, PNG, JPG ou WebP, 20 Mo maximum."><input id="file" name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="field h-auto py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-surface file:px-3 file:py-1.5 file:font-medium" /></Field>
      {error && !Object.keys(fields).length && <Notice tone="bad">{error}</Notice>}
      <Button type="submit" disabled={pending}>{pending ? "Envoi…" : "Envoyer la demande"}</Button>
    </form>
  );
}
