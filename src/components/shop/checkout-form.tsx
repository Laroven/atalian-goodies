"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { placeOrderAction } from "@/app/(boutique)/actions";
import { formatCents } from "@/domain/money";
import { orderTotals, shippingFee } from "@/domain/pricing";
import { delay } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { Field, Notice, Totals } from "../kit";
import { Button } from "../ui/button";

const schema = z.object({ agencyId: z.string().min(1, "Choisissez une agence."), costCenterId: z.string(), addressId: z.string().min(1, "Choisissez une adresse de livraison."), shippingMethodId: z.string().min(1, "Choisissez un mode de livraison."), recipient: z.string().trim().min(2, "Indiquez le destinataire.").max(120), internalRef: z.string().max(60), comment: z.string().max(1000) });
type Form = z.infer<typeof schema>;
type Props = {
  agencies: { id: string; name: string; region: string }[]; costCenters: { id: string; code: string; name: string; agencyId: string | null }[]; addresses: { id: string; label: string; kind: string; agencyId: string | null; line1: string; postalCode: string; city: string }[];
  methods: { id: string; name: string; description: string | null; feeCents: number; freeFromCents: number | null; leadMin: number; leadMax: number }[];
  lines: { id: string; name: string; label: string; quantity: number; unitCents: number; lineCents: number }[]; vatBp: number; showTtc: boolean; me: { name: string; agencyId: string | null; costCenterId: string | null }; approvalNotice: string | null;
};
export function CheckoutForm(p: Props) {
  const router = useRouter(), [key] = useState(() => crypto.randomUUID()), [done, setDone] = useState(false); // clé stable : un double envoi ne crée jamais deux commandes
  const addressFor = (agency: string) => (p.addresses.find((a) => a.agencyId === agency) ?? p.addresses[0])?.id ?? "";
  const agency0 = p.me.agencyId ?? "";
  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { agencyId: agency0, costCenterId: p.me.costCenterId ?? p.costCenters.find((c) => c.agencyId === agency0)?.id ?? "", addressId: addressFor(agency0), shippingMethodId: p.methods[0]?.id ?? "", recipient: p.me.name, internalRef: "", comment: "" } });
  const [agencyId, methodId] = useWatch({ control, name: ["agencyId", "shippingMethodId"] });
  const sub = p.lines.reduce((s, l) => s + l.lineCents, 0), method = p.methods.find((m) => m.id === methodId);
  const totals = useMemo(() => orderTotals(p.lines, method ? shippingFee(method, sub) : 0, p.vatBp), [p.lines, p.vatBp, method, sub]);
  const { run, pending, error } = useAction(placeOrderAction, { refresh: false, onDone: (r) => { setDone(true); router.push(`/commandes/${r.number}?confirmation=1`); router.refresh(); } });
  const err = (k: keyof Form) => errors[k]?.message, inp = (k: keyof Form) => ({ id: k, className: "field", "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${k}-error` : undefined, ...register(k) });
  const regions = [...new Set(p.agencies.map((a) => a.region))];
  return (
    <form noValidate onSubmit={handleSubmit((v) => run({ ...v, idempotencyKey: key, expectedTotalCents: totals.total }))} className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-12">
      <div className="space-y-10">
        <fieldset><legend className="mb-4 font-heading text-xl font-bold">Rattachement</legend><div className="grid gap-5 sm:grid-cols-2">
          <Field label="Agence" name="agencyId" error={err("agencyId")}><select {...inp("agencyId")} onChange={(e) => { void register("agencyId").onChange(e); setValue("addressId", addressFor(e.target.value), { shouldValidate: true }); setValue("costCenterId", p.costCenters.find((c) => c.agencyId === e.target.value)?.id ?? ""); }}><option value="">Choisir une agence</option>{regions.map((r) => <optgroup key={r} label={r}>{p.agencies.filter((a) => a.region === r).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>)}</select></Field>
          <Field label="Centre de coût" name="costCenterId" optional><select {...inp("costCenterId")}><option value="">Non précisé</option>{p.costCenters.filter((c) => !c.agencyId || c.agencyId === agencyId).map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}</select></Field>
          <Field label="Référence interne" name="internalRef" optional className="sm:col-span-2"><input {...inp("internalRef")} maxLength={60} /></Field></div></fieldset>
        <fieldset><legend className="mb-4 font-heading text-xl font-bold">Livraison</legend><div className="grid gap-5 sm:grid-cols-2">
          <Field label="Adresse de livraison" name="addressId" error={err("addressId")} className="sm:col-span-2" hint="Adresses autorisées par votre administration."><select {...inp("addressId")}><option value="">Choisir une adresse</option>{p.addresses.map((a) => <option key={a.id} value={a.id}>{a.label} — {a.line1}, {a.postalCode} {a.city}</option>)}</select></Field>
          <Field label="À l'attention de" name="recipient" error={err("recipient")} className="sm:col-span-2"><input {...inp("recipient")} maxLength={120} autoComplete="name" /></Field></div>
          <div className="mt-5 space-y-2.5" role="radiogroup" aria-label="Mode de livraison">{p.methods.map((m) => { const fee = shippingFee(m, sub); return <label key={m.id} className="flex cursor-pointer items-center gap-4 rounded-xl border border-input p-4 transition-colors has-checked:border-orange-deep has-checked:bg-orange-tint"><input type="radio" value={m.id} {...register("shippingMethodId")} className="size-[1.1rem] accent-orange-deep" /><span className="flex-1"><span className="font-semibold">{m.name}</span><span className="block text-sm text-grey">{m.description ? `${m.description.replace(/\.$/, "")}, ` : ""}{delay(m.leadMin, m.leadMax)} après préparation.</span></span><span className="tnum font-semibold">{fee ? formatCents(fee) : "Offerte"}</span></label>; })}</div></fieldset>
        <Field label="Commentaire" name="comment" optional><textarea {...inp("comment")} maxLength={1000} placeholder="Horaires de réception, contraintes d'accès…" /></Field>
      </div>
      <aside className="panel p-6 lg:sticky lg:top-40">
        <h2 className="mb-3 text-lg font-bold">Votre commande</h2>
        <ul className="mb-4 divide-y divide-line border-b border-line">{p.lines.map((l) => <li key={l.id} className="flex justify-between gap-4 py-2.5 text-sm"><span><span className="font-medium">{l.name}</span><span className="block text-grey">{l.quantity} × {formatCents(l.unitCents)}, {l.label}</span></span><span className="tnum font-medium whitespace-nowrap">{formatCents(l.lineCents)}</span></li>)}</ul>
        <Totals t={totals} vatBp={p.vatBp} showTtc={p.showTtc} />
        {p.approvalNotice && <Notice tone="warn" className="mt-4">{p.approvalNotice}</Notice>}{error && <Notice tone="bad" className="mt-4">{error}</Notice>}
        <Button type="submit" size="lg" className="mt-5 w-full" disabled={pending || done}>{pending || done ? "Enregistrement…" : "Confirmer la commande"}</Button>
        <p className="mt-3 text-sm text-grey">Aucun paiement en ligne. La commande sera facturée selon les modalités convenues entre ATALIAN et Fanystyle.</p>
      </aside>
    </form>
  );
}
