"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { kitAction, receiveAction, replenishAction, tiersAction } from "@/app/admin/actions";
import { centsToInput } from "@/domain/money";
import { useAction } from "@/lib/use-action";
import { Field, Notice } from "../kit";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";

type Opt = { id: string; label: string }; type Line = { variantId: string; quantity: number };
function Lines({ lines, setLines, options }: { lines: Line[]; setLines: (l: Line[]) => void; options: Opt[] }) {
  const set = (i: number, p: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  return (
    <div className="space-y-2">{lines.map((l, i) => <div key={i} className="grid grid-cols-[1fr_6rem_2.25rem] gap-2"><select aria-label="Référence" value={l.variantId} onChange={(e) => set(i, { variantId: e.target.value })} className="field h-10 min-w-0 text-sm"><option value="">Choisir une référence</option>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select><input aria-label="Quantité" type="number" min={1} value={l.quantity || ""} onChange={(e) => set(i, { quantity: Number(e.target.value) })} className="field h-10 text-right text-sm" /><Button variant="ghost" size="icon-sm" className="h-10" aria-label="Retirer la ligne" onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 /></Button></div>)}
      <Button variant="outline" size="sm" onClick={() => setLines([...lines, { variantId: "", quantity: 1 }])}><Plus />Ajouter une référence</Button></div>
  );
}
export function KitEditor({ productId, items, options }: { productId: string; items: Line[]; options: Opt[] }) {
  const [lines, setLines] = useState(items), a = useAction(kitAction, { success: "Composition enregistrée." });
  return <div><Lines lines={lines} setLines={setLines} options={options} />{a.error && <Notice tone="bad" className="mt-4">{a.error}</Notice>}<Button className="mt-5" disabled={a.pending} onClick={() => a.run({ productId, items: lines })}>{a.pending ? "Enregistrement…" : "Enregistrer la composition"}</Button></div>;
}
export function ReplenishDialog({ options, suppliers, warehouses }: { options: Opt[]; suppliers: { id: string; name: string }[]; warehouses: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false), [lines, setLines] = useState<Line[]>([{ variantId: "", quantity: 1 }]), a = useAction(replenishAction, { success: "Réapprovisionnement enregistré.", onDone: () => { setOpen(false); setLines([{ variantId: "", quantity: 1 }]); } });
  const sel = (n: string, label: string, l: { id: string; name: string }[]) => <Field label={label} name={n} error={a.fields[n]}><select id={n} name={n} className="field" defaultValue={l.length === 1 ? l[0]!.id : ""}><option value="">Choisir</option>{l.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>;
  return (
    <Dialog open={open} onOpenChange={setOpen}><DialogTrigger render={<Button />}><Plus />Nouveau réapprovisionnement</DialogTrigger><DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl"><DialogTitle className="text-lg font-bold">Nouveau réapprovisionnement</DialogTitle><DialogDescription>Les quantités s&apos;affichent en « attendu » et n&apos;entrent en stock qu&apos;à la réception.</DialogDescription>
      <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), g = (k: string) => String(f.get(k) ?? ""); a.run({ supplierId: g("supplierId"), warehouseId: g("warehouseId"), expectedAt: g("expectedAt") || null, notes: g("notes"), items: lines }); }}><div className="grid gap-4 sm:grid-cols-2">{sel("supplierId", "Fournisseur", suppliers)}{sel("warehouseId", "Entrepôt", warehouses)}<Field label="Réception prévue" name="expectedAt" optional><input id="expectedAt" name="expectedAt" type="date" className="field" /></Field><Field label="Notes" name="notes" optional><input id="notes" name="notes" className="field" /></Field></div><Lines lines={lines} setLines={setLines} options={options} />{a.error && <Notice tone="bad">{a.error}</Notice>}<div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button type="submit" disabled={a.pending}>{a.pending ? "Enregistrement…" : "Enregistrer"}</Button></div></form></DialogContent></Dialog>
  );
}
export function ReceiveDialog({ id, number, items }: { id: string; number: string; items: { id: string; name: string; ordered: number; received: number }[] }) {
  const [open, setOpen] = useState(false), a = useAction(receiveAction, { success: "Réception enregistrée, stock mis à jour.", onDone: () => setOpen(false) }), left = items.filter((i) => i.received < i.ordered);
  return (
    <Dialog open={open} onOpenChange={setOpen}><DialogTrigger render={<Button size="sm" variant="dark" />}>Réceptionner</DialogTrigger><DialogContent><DialogTitle className="text-lg font-bold">Réception {number}</DialogTitle><DialogDescription>Saisissez les quantités réellement reçues.</DialogDescription>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); a.run({ id, receipts: left.map((i) => ({ itemId: i.id, quantity: Number(f.get(i.id)) || 0 })) }); }}>{left.map((i) => <label key={i.id} className="flex items-center justify-between gap-4 text-[.9375rem]">{i.name}<span className="flex items-center gap-2"><input name={i.id} type="number" min={0} max={i.ordered - i.received} defaultValue={i.ordered - i.received} className="field h-9 w-24 text-right text-sm" /><span className="w-16 text-sm text-grey">sur {i.ordered - i.received}</span></span></label>)}{a.error && <Notice tone="bad">{a.error}</Notice>}<div className="flex justify-end gap-3 pt-2"><Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button type="submit" disabled={a.pending}>{a.pending ? "Enregistrement…" : "Confirmer la réception"}</Button></div></form></DialogContent></Dialog>
  );
}
export function TiersDialog({ productId, name, tiers }: { productId: string; name: string; tiers: { minQty: number; unitCents: number }[] }) {
  const init = () => tiers.map((t) => ({ minQty: String(t.minQty), unitCents: centsToInput(t.unitCents) })), [open, setOpen] = useState(false), [v, set] = useState(init), a = useAction(tiersAction, { success: "Tarif mis à jour.", onDone: () => setOpen(false) });
  const put = (i: number, k: "minQty" | "unitCents", x: string) => set(v.map((t, j) => (j === i ? { ...t, [k]: x } : t)));
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) set(init()); }}><DialogTrigger render={<Button size="sm" variant="outline" />}>Modifier<span className="sr-only"> le tarif de {name}</span></DialogTrigger><DialogContent><DialogTitle className="text-lg font-bold">Tarif : {name}</DialogTitle><DialogDescription>Le nouveau tarif s&apos;applique aux prochaines commandes. Les commandes passées ne changent pas.</DialogDescription>
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); a.run({ productId, tiers: v }); }}><div className="grid grid-cols-[1fr_1fr_2.25rem] gap-2 text-sm text-grey"><span>À partir de</span><span>Prix unitaire HT (€)</span></div>{v.map((t, i) => <div key={i} className="grid grid-cols-[1fr_1fr_2.25rem] gap-2"><input aria-label="Quantité minimale" inputMode="numeric" value={t.minQty} onChange={(e) => put(i, "minQty", e.target.value)} className="field h-10" /><input aria-label="Prix unitaire" inputMode="decimal" value={t.unitCents} onChange={(e) => put(i, "unitCents", e.target.value)} className="field h-10" /><Button variant="ghost" size="icon-sm" className="h-10" aria-label="Retirer le palier" disabled={v.length === 1} onClick={() => set(v.filter((_, j) => j !== i))}><Trash2 /></Button></div>)}<Button variant="outline" size="sm" onClick={() => set([...v, { minQty: "", unitCents: "" }])}><Plus />Palier</Button>{a.error && <Notice tone="bad">{a.error}</Notice>}<div className="flex justify-end gap-3 pt-3"><Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button type="submit" disabled={a.pending}>{a.pending ? "Enregistrement…" : "Enregistrer"}</Button></div></form></DialogContent></Dialog>
  );
}
