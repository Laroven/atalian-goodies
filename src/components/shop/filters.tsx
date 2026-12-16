"use client";
import { SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";

type Props = { criteria: { code: string; label: string }[]; total: number };
/** Filtres portés par l'URL : partageables, compatibles avec le retour arrière et sans JavaScript. */
export function Filters({ criteria, total }: Props) {
  const params = useSearchParams(), path = usePathname(), router = useRouter(), [pending, start] = useTransition(), form = useRef<HTMLFormElement>(null), box = useRef<HTMLDetailsElement>(null);
  const apply = () => {
    const q = new URLSearchParams();
    for (const [k, v] of new FormData(form.current!)) if (v) q.append(k, String(v));
    for (const k of ["q", "selection"]) if (params.get(k)) q.set(k, params.get(k)!);
    start(() => router.push(`${path}?${q}`, { scroll: false }));
  };
  // L'URL fait foi (retour arrière, effacement) : on réaligne les champs sans recréer le formulaire, pour ne pas perdre le focus clavier.
  useEffect(() => {
    for (const el of form.current?.elements ?? []) {
      if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = params.getAll(el.name).includes(el.value);
      else if ((el instanceof HTMLInputElement || el instanceof HTMLSelectElement) && el.name) el.value = params.get(el.name) ?? "";
    }
  }, [params]);
  const active = ["critere", "min", "max", "dispo"].filter((k) => params.get(k)).length;
  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); apply(); box.current?.removeAttribute("open"); }} aria-busy={pending} className="contents">
      <div className="order-2 flex items-center justify-between gap-4 lg:col-start-2 lg:row-start-1">
        <p className="text-sm text-grey" role="status">{total} article{total > 1 ? "s" : ""}{pending && " — mise à jour…"}</p>
        <label className="flex items-center gap-2.5 text-sm whitespace-nowrap"><span className="hidden sm:inline">Trier par</span>
          <select name="tri" aria-label="Trier par" defaultValue={params.get("tri") ?? ""} onChange={apply} className="field h-10 w-auto text-sm"><option value="">Pertinence</option><option value="prix-asc">Prix croissant</option><option value="prix-desc">Prix décroissant</option><option value="nom">Nom</option><option value="nouveautes">Nouveautés</option></select></label>
      </div>
      <details ref={box} className="group order-1 rounded-xl border border-line lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:border-0 lg:[&::details-content]:block lg:[&::details-content]:[content-visibility:visible]">
        <summary className="flex items-center gap-2.5 px-4 py-3 font-semibold lg:hidden"><SlidersHorizontal className="size-4" />Filtrer{active > 0 && ` (${active})`}</summary>
        <div className="space-y-6 px-4 pt-1 pb-5 lg:p-0">
          <fieldset><legend className="mb-2 text-sm font-semibold">Critères environnementaux</legend>{criteria.map((c) => <label key={c.code} className="flex min-h-9 items-center gap-2.5 text-[.9375rem]"><input type="checkbox" name="critere" value={c.code} defaultChecked={params.getAll("critere").includes(c.code)} onChange={apply} className="size-[1.1rem] accent-orange-deep" />{c.label}</label>)}</fieldset>
          <fieldset><legend className="mb-2 text-sm font-semibold">Prix unitaire HT</legend><div className="flex items-center gap-2">{(["min", "max"] as const).map((k) => <input key={k} name={k} inputMode="decimal" aria-label={k === "min" ? "Prix minimum" : "Prix maximum"} placeholder={k === "min" ? "Min €" : "Max €"} defaultValue={params.get(k) ?? ""} className="field h-10 text-sm" />)}<Button type="submit" variant="outline" size="sm" className="h-10">OK</Button></div></fieldset>
          <fieldset><legend className="mb-2 text-sm font-semibold">Disponibilité</legend><label className="flex min-h-9 items-center gap-2.5 text-[.9375rem]"><input type="checkbox" name="dispo" value="1" defaultChecked={!!params.get("dispo")} onChange={apply} className="size-[1.1rem] accent-orange-deep" />Masquer les ruptures</label></fieldset>
          {active > 0 && <Button variant="ghost" size="sm" onClick={() => start(() => router.push(params.get("q") ? `${path}?q=${encodeURIComponent(params.get("q")!)}` : path))}>Effacer les filtres</Button>}
        </div>
      </details>
    </form>
  );
}
