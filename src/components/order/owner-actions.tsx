"use client";
import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cancelOrderAction, reorderAction, resubmitAction } from "@/app/(boutique)/actions";
import { useAction } from "@/lib/use-action";
import { Field, Notice } from "../kit";
import { CustomFields, readCustom } from "../shop/custom-fields";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";

export function Reorder({ number, small }: { number: string; small?: boolean }) {
  const router = useRouter(), a = useAction(reorderAction, { success: (r) => `${r.added} article${r.added > 1 ? "s" : ""} ajouté${r.added > 1 ? "s" : ""} au panier${r.skipped ? `, ${r.skipped} indisponible${r.skipped > 1 ? "s" : ""}` : ""}${r.custom ? `, ${r.custom} à personnaliser` : ""}.`, onDone: () => router.push(`/panier?reprise=${number}`) });
  return <Button variant="outline" size={small ? "sm" : "default"} disabled={a.pending} onClick={() => a.run(number)}><RotateCcw />{a.pending ? "Ajout…" : "Commander à nouveau"}</Button>;
}
export function CancelOrder({ number }: { number: string }) {
  const [open, setOpen] = useState(false), a = useAction(cancelOrderAction, { success: "Commande annulée.", onDone: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="destructive" />}>Annuler la commande</DialogTrigger>
      <DialogContent><DialogTitle className="text-lg font-bold">Annuler la commande {number} ?</DialogTitle><DialogDescription>Les articles réservés seront remis à disposition. Cette action est définitive.</DialogDescription>
        <form onSubmit={(e) => { e.preventDefault(); a.run({ number, reason: String(new FormData(e.currentTarget).get("reason")) }); }} className="space-y-5"><Field label="Motif" name="reason" error={a.fields.reason}><textarea id="reason" name="reason" className="field" maxLength={300} /></Field><div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setOpen(false)}>Conserver</Button><Button type="submit" variant="destructive" disabled={a.pending}>{a.pending ? "Annulation…" : "Annuler la commande"}</Button></div></form></DialogContent>
    </Dialog>
  );
}
export function Resubmit({ itemId, value, keepFileId, fileName, approved }: { itemId: string; value: { title: string; message: string; instructions: string }; keepFileId: string | null; fileName: string | null; approved: boolean }) {
  const [open, setOpen] = useState(false), a = useAction(resubmitAction, { success: "Nouvelle version envoyée en validation.", onDone: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="accent" size="sm" className="mt-3" />}>Déposer une nouvelle version</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"><DialogTitle className="text-lg font-bold">Nouvelle version</DialogTitle><DialogDescription>{fileName ? `Sans nouveau fichier, « ${fileName} » est conservé.` : "Elle remplace la version précédente et repart en validation."}</DialogDescription>
        {approved && <Notice tone="warn">Le visuel actuel est déjà validé. Le modifier annule cette validation.</Notice>}
        <form onSubmit={(e) => { e.preventDefault(); a.run({ itemId, keepFileId, ...readCustom(new FormData(e.currentTarget)) }); }}><CustomFields value={value} errors={a.fields} />{a.error && <Notice tone="bad" className="mt-4">{a.error}</Notice>}<div className="mt-6 flex justify-end gap-3"><Button variant="outline" onClick={() => setOpen(false)}>Fermer</Button><Button type="submit" disabled={a.pending}>{a.pending ? "Envoi…" : "Envoyer en validation"}</Button></div></form></DialogContent>
    </Dialog>
  );
}
