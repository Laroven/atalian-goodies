"use client";
import { ListChecks, Truck } from "lucide-react";
import { useState } from "react";
import { advanceOrderAction, itemStatusAction, shipAction } from "@/app/admin/actions";
import { STATUS, type ItemStatus } from "@/domain/order-state";
import { useAction } from "@/lib/use-action";
import { Field, Notice } from "../kit";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";

export function ItemStatusForm({ itemId, name, next, back }: { itemId: string; name: string; next: ItemStatus[]; back: ItemStatus | null }) {
  const a = useAction(itemStatusAction, { success: "Statut mis à jour.", onDone: () => setTo("") }), [to, setTo] = useState(""), reason = to === "cancelled" || (!!to && to === back);
  return (
    <form className="mt-3 flex flex-wrap items-start gap-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; a.run({ itemId, to: to as ItemStatus, comment: String(new FormData(f).get("comment") ?? "") }); }}>
      <select value={to} onChange={(e) => setTo(e.target.value)} aria-label={`Nouveau statut de ${name}`} className="field h-9 w-auto text-sm"><option value="">Faire avancer…</option>{next.map((x) => <option key={x} value={x}>{x === "cancelled" ? "Annuler cette ligne" : STATUS[x].label}</option>)}{back && <option value={back}>Revenir à « {STATUS[back].label} »</option>}</select>
      {to && <><input name="comment" aria-label="Commentaire" required={reason} placeholder={reason ? "Motif obligatoire" : "Commentaire facultatif"} className="field h-9 w-56 text-sm" /><Button type="submit" size="sm" variant={to === "cancelled" ? "destructive" : "dark"} disabled={a.pending}>{a.pending ? "Mise à jour…" : "Valider"}</Button></>}
      {a.error && <p role="alert" className="w-full text-sm text-bad">{a.error}</p>}
    </form>
  );
}
/** Traite d'un geste toutes les lignes qui peuvent franchir la même étape. */
export function AdvanceAll({ number, to, count, label }: { number: string; to: ItemStatus; count: number; label: string }) {
  const a = useAction(advanceOrderAction, { success: (r) => `${r.moved} articles ${label}.` });
  return <Button variant="dark" size="sm" disabled={a.pending} onClick={() => a.run({ number, to })}><ListChecks />{a.pending ? "Mise à jour…" : `Passer les ${count} articles ${label}`}</Button>;
}
export function ShipDialog({ number, items }: { number: string; items: { id: string; name: string; left: number }[] }) {
  const [open, setOpen] = useState(false), a = useAction(shipAction, { success: "Expédition enregistrée.", onDone: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={setOpen}><DialogTrigger render={<Button />}><Truck />Expédier</DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl"><DialogTitle className="text-lg font-bold">Enregistrer une expédition</DialogTitle><DialogDescription>Saisissez les informations remises par le transporteur. Une expédition partielle est possible.</DialogDescription>
        <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), g = (k: string) => String(f.get(k) ?? ""); a.run({ orderNumber: number, carrier: g("carrier"), trackingNumber: g("trackingNumber"), trackingUrl: g("trackingUrl"), items: items.map((i) => ({ id: i.id, quantity: Number(g(i.id)) || 0 })) }); }}>
          <fieldset className="space-y-2"><legend className="mb-2 text-sm font-semibold">Quantités expédiées</legend>{items.map((i) => <label key={i.id} className="flex items-center justify-between gap-4 text-[.9375rem]">{i.name}<span className="flex items-center gap-2"><input name={i.id} type="number" min={0} max={i.left} defaultValue={i.left} className="field h-9 w-24 text-right text-sm" /><span className="w-16 text-sm text-grey">sur {i.left}</span></span></label>)}</fieldset>
          <Field label="Transporteur" name="carrier" error={a.fields.carrier}><input id="carrier" name="carrier" className="field" /></Field><Field label="Numéro de suivi" name="trackingNumber" optional error={a.fields.trackingNumber}><input id="trackingNumber" name="trackingNumber" className="field" /></Field><Field label="Lien de suivi" name="trackingUrl" optional error={a.fields.trackingUrl}><input id="trackingUrl" name="trackingUrl" type="url" placeholder="https://" className="field" /></Field>
          {a.error && <Notice tone="bad">{a.error}</Notice>}<div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button type="submit" disabled={a.pending}>{a.pending ? "Enregistrement…" : "Confirmer l'expédition"}</Button></div></form></DialogContent></Dialog>
  );
}
