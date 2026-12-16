"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import type { Result } from "@/server/action";

type Options<R> = { success?: string | ((data: R) => string); onDone?: (data: R) => void; refresh?: boolean };
/** Appelle une Server Action : état d'attente, message de succès ou d'erreur, erreurs par champ, rafraîchissement. */
export function useAction<I, R>(fn: (input: I) => Promise<Result<R>>, o: Options<R> = {}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  // Un bouton désactivé pendant l'envoi perd le focus : on le rend au même endroit, ou au premier champ en erreur.
  const origin = useRef<HTMLElement | null>(null), failed = useRef(false);
  useEffect(() => {
    const el = origin.current;
    if (pending || !el) return;
    origin.current = null;
    const f = requestAnimationFrame(() => {
      const scope = el.closest("form, [role=dialog]") ?? document, bad = failed.current ? scope.querySelector<HTMLElement>('[aria-invalid="true"]') : null;
      if (bad) bad.focus();
      else if (el.isConnected && (!document.activeElement || document.activeElement === document.body)) el.focus();
    });
    return () => cancelAnimationFrame(f);
  }, [pending]);
  const run = (input: I) => {
    origin.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    failed.current = false;
    start(async () => {
      setError(null);
      setFields({});
      let r: Result<R>;
      try { r = await fn(input); } catch { r = { ok: false, error: "Connexion interrompue. Vérifiez le réseau puis réessayez." }; }
      if (!r) return; // redirection serveur
      if (!r.ok) { failed.current = true; setFields(r.fields ?? {}); setError(r.error); toast.error(r.error); return; }
      if (o.success) toast.success(typeof o.success === "function" ? o.success(r.data) : o.success);
      o.onDone?.(r.data);
      if (o.refresh !== false) router.refresh();
    });
  };
  return { run, pending, fields, error };
}
