"use client";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, type Path } from "react-hook-form";
import { saveProductAction } from "@/app/admin/actions";
import { SUPPLY_MODE } from "@/domain/labels";
import { centsToInput, parseEuros } from "@/domain/money";
import { useAction } from "@/lib/use-action";
import type { AdminProductDetail } from "@/server/services/products";
import { Field, Notice } from "../kit";
import { Button } from "../ui/button";
import { LeaveGuard } from "./leave-guard";

type Opt = { id: string; name: string };
type Form = {
  name: string; ref: string; categoryId: string; short: string; description: string; dimensions: string; marking: string; packagingUnit: string; supplyMode: "stock" | "stock_reserved" | "made_to_order" | "supplier" | "preorder"; minQuantity: string; multiple: string; leadMin: string; leadMax: string; approval: "inherit" | "yes" | "no";
  customizable: boolean; visible: boolean; featured: boolean; isNew: boolean; synonyms: string; shippingInfo: string; characteristics: { label: string; value: string }[]; tiers: { minQty: string; unitCents: string }[];
  variants: { vid: string; sku: string; label: string; color: string; hex: string; size: string; delta: string; active: boolean }[]; costCents: string; supplierId: string;
};
const signed = (c: number) => (c < 0 ? "-" : "") + centsToInput(Math.abs(c)), toDelta = (v: string) => (v.trim().startsWith("-") ? -1 : 1) * (parseEuros(v.replace("-", "") || "0") ?? NaN);
const Box = ({ title, hint, children, action }: { title: string; hint?: string; children: React.ReactNode; action?: React.ReactNode }) => <section className="panel p-5"><div className="mb-4 flex items-start justify-between gap-4"><div><h2 className="text-base font-bold">{title}</h2>{hint && <p className="mt-0.5 text-sm text-grey">{hint}</p>}</div>{action}</div>{children}</section>;

export function ProductForm({ p, categories, suppliers, costs }: { p: AdminProductDetail | null; categories: Opt[]; suppliers: Opt[]; costs: boolean }) {
  const router = useRouter();
  const { register, control, handleSubmit, formState: { isDirty }, reset, getValues } = useForm<Form>({ defaultValues: {
    name: p?.name ?? "", ref: p?.ref ?? "", categoryId: p?.categoryId ?? "", short: p?.short ?? "", description: p?.description ?? "", dimensions: p?.dimensions ?? "", marking: p?.marking ?? "", packagingUnit: p?.packagingUnit ?? "", supplyMode: (p?.supplyMode as Form["supplyMode"]) ?? "stock", minQuantity: String(p?.minQuantity ?? 1), multiple: String(p?.multiple ?? 1), leadMin: String(p?.leadMin ?? 3), leadMax: String(p?.leadMax ?? 5), approval: p?.approval == null ? "inherit" : p.approval ? "yes" : "no",
    customizable: p?.customizable ?? false, visible: p?.visible ?? true, featured: p?.featured ?? false, isNew: p?.isNew ?? true, synonyms: p?.synonyms ?? "", shippingInfo: p?.shippingInfo ?? "", characteristics: p?.characteristics ?? [], tiers: (p?.tiers.length ? p.tiers : [{ minQty: 1, unitCents: 0 }]).map((t) => ({ minQty: String(t.minQty), unitCents: p ? centsToInput(t.unitCents) : "" })),
    variants: p?.variants.map(({ id, color, hex, size, delta, ...v }) => ({ ...v, vid: id, color: color ?? "", hex: hex ?? "", size: size ?? "", delta: signed(delta) })) ?? [{ vid: "", sku: "", label: "Standard", color: "", hex: "", size: "", delta: "0", active: true }], costCents: centsToInput(p?.cost?.cents), supplierId: p?.cost?.supplierId ?? "" } });
  const tiers = useFieldArray({ control, name: "tiers" }), variants = useFieldArray({ control, name: "variants" }), specs = useFieldArray({ control, name: "characteristics" });
  const a = useAction(saveProductAction, { success: "Produit enregistré.", onDone: (r) => { reset(getValues()); if (!p) router.push(`/admin/produits/${r.id}`); } });
  const e = (k: string) => a.fields[k], inp = (k: Path<Form>) => ({ id: k, className: "field", "aria-invalid": !!e(k), "aria-describedby": e(k) ? `${k}-error` : undefined, ...register(k) });
  const cell = (k: Path<Form>, label: string, extra = "") => <div><input {...inp(k)} aria-label={label} title={e(k)} className={`field h-9 text-sm ${extra}`} />{e(k) && <p role="alert" className="mt-1 text-xs text-bad">{e(k)}</p>}</div>;
  const del = (fn: () => void, label: string, disabled = false) => <Button variant="ghost" size="icon-sm" aria-label={label} disabled={disabled} onClick={fn}><Trash2 /></Button>;
  const Check = ({ k, label, hint }: { k: Path<Form>; label: string; hint?: string }) => <label className="flex items-start gap-3"><input type="checkbox" {...register(k)} className="mt-0.5 size-[1.1rem] accent-orange-deep" /><span><span className="font-medium">{label}</span>{hint && <span className="block text-sm text-grey">{hint}</span>}</span></label>;
  return (
    <form noValidate onSubmit={handleSubmit((v) => a.run({ id: p?.id ?? "", ...v, variants: v.variants.map(({ vid, ...x }) => ({ ...x, id: vid, delta: toDelta(x.delta) })) }))} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <LeaveGuard dirty={isDirty && !a.pending} />
      <div className="space-y-6">
        <Box title="Identité"><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom" name="name" error={e("name")}><input {...inp("name")} /></Field><Field label="Référence" name="ref" error={e("ref")}><input {...inp("ref")} /></Field>
          <Field label="Catégorie" name="categoryId" error={e("categoryId")}><select {...inp("categoryId")}><option value="">Choisir</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field><Field label="Dimensions" name="dimensions" optional><input {...inp("dimensions")} /></Field>
          <Field label="Description courte" name="short" error={e("short")} className="sm:col-span-2"><input {...inp("short")} maxLength={240} /></Field><Field label="Description" name="description" className="sm:col-span-2"><textarea {...inp("description")} rows={5} /></Field>
          <Field label="Marquage ATALIAN" name="marking" optional><input {...inp("marking")} placeholder="Technique et emplacement" /></Field><Field label="Conditionnement" name="packagingUnit" optional><input {...inp("packagingUnit")} placeholder="Carton de 50" /></Field></div></Box>
        {!p?.isKit && <Box title="Variantes" hint="Retirer une variante la désactive : les commandes passées restent intactes." action={<Button variant="outline" size="sm" onClick={() => variants.append({ vid: "", sku: "", label: "", color: "", hex: "", size: "", delta: "0", active: true })}><Plus />Ajouter</Button>}>
          {e("variants") && <Notice tone="bad" className="mb-3">{e("variants")}</Notice>}<div className="overflow-x-auto"><table className="w-full min-w-[46rem] text-sm"><thead><tr>{["SKU", "Libellé", "Couleur", "Code couleur", "Taille", "Écart de prix €", "Active", ""].map((h) => <th key={h} className="pr-2 pb-2 text-left font-medium text-grey">{h || <span className="sr-only">Retirer</span>}</th>)}</tr></thead><tbody>{variants.fields.map((f, i) => <tr key={f.id} className="align-top [&>td]:pr-2 [&>td]:pb-2"><td>{cell(`variants.${i}.sku`, "SKU")}</td><td>{cell(`variants.${i}.label`, "Libellé")}</td><td>{cell(`variants.${i}.color`, "Couleur")}</td><td>{cell(`variants.${i}.hex`, "Code couleur", "w-28")}</td><td>{cell(`variants.${i}.size`, "Taille", "w-16")}</td><td>{cell(`variants.${i}.delta`, "Écart de prix", "w-24 text-right")}</td><td className="pt-2"><input type="checkbox" aria-label="Active" {...register(`variants.${i}.active`)} className="size-[1.1rem] accent-orange-deep" /></td><td>{del(() => variants.remove(i), "Retirer la variante", variants.fields.length === 1)}</td></tr>)}</tbody></table></div></Box>}
        <Box title="Caractéristiques" hint="Libellé et valeur affichés sur la fiche." action={<Button variant="outline" size="sm" onClick={() => specs.append({ label: "", value: "" })}><Plus />Ajouter</Button>}>{specs.fields.length ? <div className="space-y-2">{specs.fields.map((f, i) => <div key={f.id} className="grid grid-cols-[1fr_1.6fr_auto] gap-2">{cell(`characteristics.${i}.label`, "Libellé")}{cell(`characteristics.${i}.value`, "Valeur")}{del(() => specs.remove(i), "Retirer la caractéristique")}</div>)}</div> : <p className="text-sm text-grey">Aucune caractéristique.</p>}</Box>
        <Box title="Recherche et livraison"><div className="space-y-4"><Field label="Synonymes" name="synonyms" optional hint="Mots que les équipes pourraient employer, séparés par des espaces."><input {...inp("synonyms")} /></Field><Field label="Informations de livraison" name="shippingInfo" optional><input {...inp("shippingInfo")} /></Field></div></Box>
      </div>
      <div className="space-y-6 xl:sticky xl:top-20">
        <Box title="Tarif HT" action={<Button variant="outline" size="sm" onClick={() => tiers.append({ minQty: "", unitCents: "" })}><Plus />Palier</Button>}>{e("tiers") && <Notice tone="bad" className="mb-3">{e("tiers")}</Notice>}<div className="space-y-2"><div className="grid grid-cols-[1fr_1fr_2.25rem] gap-2 text-sm text-grey"><span>À partir de</span><span>Prix unitaire €</span></div>{tiers.fields.map((f, i) => <div key={f.id} className="grid grid-cols-[1fr_1fr_2.25rem] gap-2">{cell(`tiers.${i}.minQty`, "Quantité minimale du palier")}{cell(`tiers.${i}.unitCents`, "Prix unitaire")}{del(() => tiers.remove(i), "Retirer le palier", tiers.fields.length === 1)}</div>)}</div></Box>
        <Box title="Commande et délais"><div className="grid grid-cols-2 gap-4"><Field label="Approvisionnement" name="supplyMode" className="col-span-2"><select {...inp("supplyMode")}>{Object.entries(SUPPLY_MODE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field><Field label="Quantité minimale" name="minQuantity" error={e("minQuantity")}><input {...inp("minQuantity")} inputMode="numeric" /></Field><Field label="Multiple" name="multiple" error={e("multiple")}><input {...inp("multiple")} inputMode="numeric" /></Field><Field label="Délai min. (jours)" name="leadMin" error={e("leadMin")}><input {...inp("leadMin")} inputMode="numeric" /></Field><Field label="Délai max. (jours)" name="leadMax" error={e("leadMax")}><input {...inp("leadMax")} inputMode="numeric" /></Field>
          <Field label="Validation communication" name="approval" className="col-span-2"><select {...inp("approval")}><option value="inherit">Selon la catégorie</option><option value="yes">Toujours requise</option><option value="no">Jamais requise</option></select></Field></div></Box>
        {costs && <Box title="Interne Fanystyle" hint="Jamais visible par ATALIAN."><div className="space-y-4"><Field label="Prix d'achat HT (€)" name="costCents" optional error={e("costCents")}><input {...inp("costCents")} inputMode="decimal" /></Field><Field label="Fournisseur" name="supplierId" optional><select {...inp("supplierId")}><option value="">Non précisé</option>{suppliers.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field></div></Box>}
        <Box title="Affichage"><div className="space-y-3">{Check({ k: "visible", label: "Visible au catalogue", hint: "Sous réserve de validation RSE." })}{Check({ k: "featured", label: "Incontournable" })}{Check({ k: "isNew", label: "Nouveauté" })}{Check({ k: "customizable", label: "Personnalisable" })}</div></Box>
        {a.error && <Notice tone="bad">{a.error}</Notice>}<Button type="submit" size="lg" className="w-full" disabled={a.pending || (!!p && !isDirty)}>{a.pending ? "Enregistrement…" : p ? (isDirty ? "Enregistrer les modifications" : "Aucune modification") : "Créer en brouillon"}</Button>
      </div>
    </form>
  );
}
