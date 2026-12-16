"use client";
import { Check, PencilLine, X } from "lucide-react";
import { useState } from "react";
import { decideAction } from "@/app/admin/actions";
import { useAction } from "@/lib/use-action";
import { Field, Notice } from "../kit";
import { Button } from "../ui/button";
export function DecisionForm({ requestId, versionId, version }: { requestId: string; versionId: string; version: number }) {
  const [comment, setComment] = useState(""), a = useAction(decideAction, { success: "Décision enregistrée. Le demandeur est prévenu." });
  const go = (decision: "approved" | "rejected" | "changes_requested") => a.run({ requestId, versionId, decision, comment });
  return (
    <div><p className="mb-4 text-sm text-grey">Votre décision porte sur la version {version}. Toute modification ultérieure du visuel annulera l&apos;accord.</p>
      <Field label="Commentaire" name="comment" error={a.fields.comment} hint="Obligatoire pour un refus ou une modification."><textarea id="comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1500} aria-invalid={!!a.fields.comment} className="field" /></Field>
      {a.error && !a.fields.comment && <Notice tone="bad" className="mt-4">{a.error}</Notice>}
      <div className="mt-5 grid gap-2.5"><Button variant="success" size="lg" disabled={a.pending} onClick={() => go("approved")}><Check />Approuver le visuel</Button><Button variant="outline" disabled={a.pending} onClick={() => go("changes_requested")}><PencilLine />Demander une modification</Button><Button variant="destructive" disabled={a.pending} onClick={() => go("rejected")}><X />Refuser</Button></div></div>
  );
}
