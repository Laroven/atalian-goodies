"use client";
import { FileCheck2 } from "lucide-react";
import { useState } from "react";
import { importAction } from "@/app/admin/actions";
import { plural } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { Field, Notice } from "../kit";
import { Button } from "../ui/button";
export function ImportForm() {
  type R = { products: number; variants: number; errors: string[]; committed: boolean };
  const [file, setFile] = useState<File | null>(null), [r, setR] = useState<R | null>(null), a = useAction(importAction, { onDone: setR });
  return (
    <div className="space-y-5"><Field label="Fichier CSV" name="csv" hint="Séparateur point-virgule ou virgule, encodage UTF-8, 2 000 lignes maximum."><input id="csv" type="file" accept=".csv,text/csv" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setR(null); }} className="field h-auto py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-surface file:px-3 file:py-1.5 file:font-medium" /></Field>
      <Button variant="dark" disabled={!file || a.pending} onClick={() => a.run({ file: file!, commit: false })}><FileCheck2 />{a.pending ? "Contrôle…" : "Contrôler le fichier"}</Button>{a.error && <Notice tone="bad">{a.error}</Notice>}
      {r && !r.committed && (r.errors.length ? <Notice tone="bad"><p className="font-semibold">{plural(r.errors.length, "erreur")} à corriger. Rien n&apos;a été importé.</p><ul className="mt-2 list-disc pl-5">{r.errors.map((e) => <li key={e}>{e}</li>)}</ul></Notice> : <div className="rounded-xl border border-line p-5"><p className="font-semibold">Fichier valide : {plural(r.products, "produit")}, {plural(r.variants, "variante")}.</p><p className="mt-1 text-sm text-grey">Les produits seront créés en brouillon, sans apparaître au catalogue.</p><Button className="mt-4" disabled={a.pending} onClick={() => a.run({ file: file!, commit: true })}>{a.pending ? "Import…" : "Importer"}</Button></div>)}
      {r?.committed && <Notice tone="ok">{plural(r.products, "produit importé", "produits importés")} en brouillon.</Notice>}</div>
  );
}
