import { ChevronLeft, ChevronRight, CircleAlert, Info, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "cn";
import { STATUS, type ItemStatus } from "@/domain/order-state";
import { formatCents } from "@/domain/money";

const TONES: Record<string, string> = {
  ok: "bg-leaf-tint text-leaf-deep", warn: "bg-sun-tint text-sun-deep", bad: "bg-bad-tint text-bad", info: "bg-cyan-tint text-cyan-deep", mute: "bg-surface text-grey", brand: "bg-orange-tint text-orange-deep",
};
export const Badge = ({ tone = "mute", children, className }: { tone?: string; children: ReactNode; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[.8125rem] leading-5 font-medium", TONES[tone], className)}>{children}</span>
);
export const StatusBadge = ({ status }: { status: ItemStatus }) => <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>;
export const FromMap = ({ map, value }: { map: Record<string, { label: string; tone: string }>; value: string }) => <Badge tone={map[value]?.tone}>{map[value]?.label ?? value}</Badge>;

/** Logo officiel, jamais recomposé ni recoloré. Le fichier public/brand/* est la copie conforme du SVG fourni. */
export const Logo = ({ white, className }: { white?: boolean; className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- SVG statique
  <img src={white ? "/brand/atalian-blanc.svg" : "/brand/atalian.svg"} alt="ATALIAN" width={797} height={298} className={cn("h-11 w-auto", className)} />
);

/** Symbole officiel seul : coordonnées et couleurs reprises telles quelles du SVG fourni. Usage décoratif. */
export const Symbol = ({ className }: { className?: string }) => (
  <svg viewBox="362.22 0 128.56 123.65" className={className} aria-hidden>
    <polygon fill="#ef7c16" points="445.52 106.68 407.46 123.65 407.46 74.06 445.52 57.09" /><polygon fill="#00b5e2" points="362.22 106.68 400.27 123.65 400.27 74.06 362.22 57.09" />
    <polygon fill="#fdc400" points="490.78 16.96 452.71 0 452.71 49.58 490.78 66.55" /><polygon fill="#74af27" points="407.46 16.96 445.52 0 445.52 49.58 407.46 66.55" />
  </svg>
);

export const PageHeader = ({ title, children, intro }: { title: string; intro?: ReactNode; children?: ReactNode }) => (
  <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
    <div className="max-w-2xl">
      <h1 className="text-[1.75rem] leading-tight font-bold sm:text-[2rem]">{title}</h1>
      {intro && <p className="mt-2 text-grey">{intro}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
);
export const Crumbs = ({ items }: { items: [string, string?][] }) => (
  <nav aria-label="Fil d'Ariane" className="mb-5 text-sm text-grey">
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {items.map(([label, href], i) => (
        <li key={label} className="flex items-center gap-2">
          {i > 0 && <ChevronRight className="size-3.5" aria-hidden />}
          {href ? <Link href={href} className="py-1 underline-offset-4 hover:text-night hover:underline">{label}</Link> : <span aria-current="page" className="font-medium text-night">{label}</span>}
        </li>
      ))}
    </ol>
  </nav>
);
export const SectionTitle = ({ title, href, more = "Voir tout" }: { title: string; href?: string; more?: string }) => (
  <div className="mb-4 flex items-baseline justify-between gap-4">
    <h2 className="relative pb-2 text-xl leading-tight font-bold after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-11 after:rounded-full after:bg-orange">{title}</h2>
    {href && <Link href={href} className="link text-sm whitespace-nowrap">{more}</Link>}
  </div>
);
export const Empty = ({ icon: I, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="rounded-xl border border-dashed border-input bg-surface/50 px-6 py-14 text-center">
    <I className="mx-auto size-8 text-orange-deep" strokeWidth={1.6} aria-hidden />
    <p className="mt-4 font-heading text-lg font-semibold">{title}</p>
    {children && <div className="mx-auto mt-1.5 max-w-md text-grey">{children}</div>}
    {action && <div className="mt-6 flex justify-center gap-3">{action}</div>}
  </div>
);
export const Notice = ({ tone = "info", children, className }: { tone?: "info" | "warn" | "bad" | "ok"; children: ReactNode; className?: string }) => {
  const I = tone === "info" || tone === "ok" ? Info : CircleAlert;
  return <div role={tone === "bad" ? "alert" : undefined} className={cn("flex gap-3 rounded-lg px-4 py-3 text-sm", TONES[tone], className)}><I className="mt-0.5 size-4 shrink-0" aria-hidden /><div>{children}</div></div>;
};
export const Field = ({ label, name, error, hint, optional, children, className }: { label: string; name: string; error?: string; hint?: ReactNode; optional?: boolean; children: ReactNode; className?: string }) => (
  <div className={className}>
    <label htmlFor={name} className="mb-1.5 block text-sm font-semibold">{label}{optional && <span className="ml-1.5 font-normal text-grey">facultatif</span>}</label>
    {children}
    {hint && !error && <p id={`${name}-hint`} className="mt-1.5 text-[.8125rem] text-grey">{hint}</p>}
    {error && <p id={`${name}-error`} role="alert" className="mt-1.5 text-[.8125rem] font-medium text-bad">{error}</p>}
  </div>
);
/** Attributs d'accessibilité d'un champ relié à <Field>. */
export const fieldProps = (name: string, error?: string) => ({ id: name, name, className: "field", "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${name}-error` : undefined }) as const;

export const Pagination = ({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) => {
  if (pages <= 1) return null;
  const shown = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1);
  const cls = "grid h-10 min-w-10 place-items-center rounded-lg border border-line px-3 text-sm font-medium hover:border-night/40";
  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-1.5">
      {page > 1 && <Link href={href(page - 1)} className={cls} aria-label="Page précédente"><ChevronLeft className="size-4" /></Link>}
      {shown.map((p, i) => <span key={p} className="contents">{i > 0 && p - shown[i - 1]! > 1 && <span className="px-1 text-grey">…</span>}<Link href={href(p)} aria-current={p === page ? "page" : undefined} className={cn(cls, p === page && "border-night bg-night text-white")}>{p}</Link></span>)}
      {page < pages && <Link href={href(page + 1)} className={cls} aria-label="Page suivante"><ChevronRight className="size-4" /></Link>}
    </nav>
  );
};
export const Totals = ({ t, vatBp, showTtc, shippingLabel = "Livraison" }: { t: { subtotal: number; removed?: number; discount?: number; shipping: number; net: number; vat: number; total: number }; vatBp: number; showTtc: boolean; shippingLabel?: string }) => (
  <dl className="tnum space-y-2.5 text-[.9375rem]">
    <Row k="Articles HT" v={formatCents(t.subtotal)} />
    {!!t.removed && <Row k="Refusé ou annulé" v={`− ${formatCents(t.removed)}`} />}
    {!!t.discount && <Row k="Remise" v={`− ${formatCents(t.discount)}`} />}
    <Row k={shippingLabel} v={t.shipping ? formatCents(t.shipping) : "Offerte"} />
    <div className="flex justify-between gap-4 border-t border-line pt-3 font-heading text-lg font-bold"><dt>{t.removed ? "Montant à facturer HT" : "Total HT"}</dt><dd>{formatCents(t.net)}</dd></div>
    {showTtc && <><Row k={`TVA (${(vatBp / 100).toLocaleString("fr-FR")} %)`} v={formatCents(t.vat)} /><Row k="Total TTC" v={formatCents(t.total)} /></>}
  </dl>
);
const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-4"><dt className="text-grey">{k}</dt><dd className="font-medium">{v}</dd></div>;
