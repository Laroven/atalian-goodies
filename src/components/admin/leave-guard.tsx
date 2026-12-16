"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";

/** Prévient avant de perdre une saisie : lien interne (fenêtre de l'application) ou fermeture de l'onglet (fenêtre du navigateur). */
export function LeaveGuard({ dirty }: { dirty: boolean }) {
  const [to, setTo] = useState<string | null>(null), router = useRouter();
  useEffect(() => {
    if (!dirty) return;
    const close = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.origin !== location.origin || a.hasAttribute("download") || e.metaKey || e.ctrlKey || e.shiftKey || (a.pathname === location.pathname && a.hash)) return;
      e.preventDefault(); e.stopImmediatePropagation(); setTo(a.pathname + a.search + a.hash);
    };
    window.addEventListener("beforeunload", close); window.addEventListener("click", click, true); // capture : avant le routeur
    return () => { window.removeEventListener("beforeunload", close); window.removeEventListener("click", click, true); };
  }, [dirty]);
  return (
    <Dialog open={!!to} onOpenChange={(o) => !o && setTo(null)}><DialogContent><DialogTitle className="text-lg font-bold">Quitter sans enregistrer ?</DialogTitle><DialogDescription>Vos modifications sur cette page seront perdues.</DialogDescription>
      <div className="flex justify-end gap-3"><Button variant="destructive" onClick={() => { const t = to!; setTo(null); router.push(t); }}>Quitter sans enregistrer</Button><Button onClick={() => setTo(null)}>Continuer la saisie</Button></div></DialogContent></Dialog>
  );
}
