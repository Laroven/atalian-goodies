"use client";
import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { submitSearch } from "@/app/(boutique)/actions";
import { formatCents } from "@/domain/money";
import { mediaUrl } from "@/lib/media";

type Hit = { slug: string; name: string; category: string; image: string | null; fromCents: number };
export function SearchBox() {
  const id = useId(), params = useSearchParams(), path = usePathname(), current = path.startsWith("/catalogue") ? (params.get("q") ?? "") : "";
  const [q, setQ] = useState(current), [hits, setHits] = useState<Hit[]>([]), [open, setOpen] = useState(false), [at, setAt] = useState(-1);
  const form = useRef<HTMLFormElement>(null), typed = useRef(false);
  const [seen, setSeen] = useState(path + current);
  if (seen !== path + current) { setSeen(path + current); setQ(current); setOpen(false); }
  useEffect(() => {
    if (!typed.current || q.trim().length < 2) return;
    const c = new AbortController();
    const t = setTimeout(() => fetch(`/api/suggestions?q=${encodeURIComponent(q.trim())}`, { signal: c.signal }).then((r) => (r.ok ? r.json() : [])).then((h: Hit[]) => { setHits(h); setAt(-1); setOpen(true); }).catch(() => {}), 180);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  const shown = open && q.trim().length >= 2;
  return (
    <form ref={form} action={submitSearch} role="search" className="relative w-full" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label htmlFor={id} className="sr-only">Rechercher un produit</label>
      <input id={id} name="q" type="search" value={q} maxLength={80} autoComplete="off" placeholder="Rechercher un produit, une référence…" className="field pr-12 [&::-webkit-search-cancel-button]:hidden"
        role="combobox" aria-expanded={shown} aria-controls={`${id}-l`} aria-autocomplete="list" aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
        onChange={(e) => { typed.current = true; setQ(e.target.value); if (e.target.value.trim().length < 2) setHits([]); }} onFocus={() => hits.length && setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          else if (shown && hits.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); setAt((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length); }
          else if (e.key === "Enter" && at >= 0) { e.preventDefault(); form.current?.querySelector<HTMLAnchorElement>(`#${CSS.escape(`${id}-${at}`)}`)?.click(); setOpen(false); }
        }} />
      <button type="submit" aria-label="Lancer la recherche" className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-night hover:text-orange-deep"><Search className="size-5" /></button>
      {shown && (
        <div className="absolute inset-x-0 top-full z-40 mt-1.5 overflow-hidden rounded-lg border border-line bg-white shadow-lift">
          <ul id={`${id}-l`} role="listbox" aria-label="Suggestions">
            {hits.map((h, i) => (
              <li key={h.slug} role="option" aria-selected={i === at}>
                <Link id={`${id}-${i}`} href={`/produits/${h.slug}`} tabIndex={-1} onClick={() => setOpen(false)} className={`flex items-center gap-3 px-3 py-2 hover:bg-surface ${i === at ? "bg-surface" : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- route privée */}
                  <img src={mediaUrl(h.image, 160)} alt="" width={44} height={44} className="size-11 rounded-md bg-surface object-cover" />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{h.name}</span><span className="text-[.8125rem] text-grey">{h.category}</span></span>
                  <span className="tnum text-sm whitespace-nowrap">dès {formatCents(h.fromCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {!hits.length && <p className="px-4 py-3 text-sm text-grey">Aucune suggestion. Validez pour lancer la recherche complète.</p>}
        </div>
      )}
    </form>
  );
}
