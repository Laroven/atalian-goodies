"use client";
import { ClipboardList, Gift, Heart, House, LayoutGrid, LogOut, Megaphone, Menu, PencilRuler, Settings2, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const LINKS = [
  { href: "/", label: "Accueil", icon: House },
  { href: "/catalogue", label: "Catalogue", icon: LayoutGrid, also: "/produits" },
  { href: "/kits-de-bienvenue", label: "Kit de bienvenue", icon: Gift },
  { href: "/personnalisation", label: "Demande de personnalisation", icon: PencilRuler },
  { href: "/supports-de-communication", label: "Supports de communication", icon: Megaphone },
];
const useActive = () => { const p = usePathname(); return (l: (typeof LINKS)[number]) => (l.href === "/" ? p === "/" : p.startsWith(l.href) || (!!l.also && p.startsWith(l.also))); };

export function MainNav() {
  const active = useActive();
  return (
    <nav aria-label="Navigation principale" className="hidden bg-night text-white lg:block">
      <ul className="wrap flex justify-between gap-2">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} aria-current={active(l) ? "page" : undefined} className="relative flex h-13 items-center gap-2.5 px-1 text-[.9375rem] font-medium text-white/85 transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:origin-left after:scale-x-0 after:bg-orange after:transition-transform after:duration-200 hover:text-white hover:after:scale-x-100 aria-[current]:text-white aria-[current]:after:scale-x-100">
              <l.icon className="size-[1.15rem]" strokeWidth={1.8} aria-hidden />{l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
export function MobileNav({ backOffice }: { backOffice: boolean }) {
  const [open, setOpen] = useState(false), active = useActive();
  const item = "flex items-center gap-3 rounded-lg px-3 py-3 font-medium hover:bg-surface aria-[current]:bg-orange-tint";
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger aria-label="Ouvrir le menu" className="grid size-11 place-items-center rounded-lg hover:bg-surface lg:hidden"><Menu className="size-6" /></SheetTrigger>
      <SheetContent side="left" className="w-[86vw] max-w-sm gap-0 p-4">
        <SheetTitle className="mb-4 px-3 font-heading text-lg font-bold">Menu</SheetTitle>
        <nav aria-label="Navigation principale"><ul className="space-y-1">
          {LINKS.map((l) => <li key={l.href}><Link href={l.href} onClick={() => setOpen(false)} aria-current={active(l) ? "page" : undefined} className={item}><l.icon className="size-5" strokeWidth={1.8} />{l.label}</Link></li>)}
          <li className="my-3 border-t border-line" />
          <li><Link href="/commandes" onClick={() => setOpen(false)} className={item}><ClipboardList className="size-5" strokeWidth={1.8} />Mes commandes</Link></li>
          <li><Link href="/favoris" onClick={() => setOpen(false)} className={item}><Heart className="size-5" strokeWidth={1.8} />Mes favoris</Link></li>
          <li><Link href="/compte" onClick={() => setOpen(false)} className={item}><UserRound className="size-5" strokeWidth={1.8} />Mon compte</Link></li>
          {backOffice && <li><Link href="/admin" onClick={() => setOpen(false)} className={item}><Settings2 className="size-5" strokeWidth={1.8} />Back-office</Link></li>}
        </ul></nav>
      </SheetContent>
    </Sheet>
  );
}
export function AccountMenu({ name, role, backOffice, compact }: { name: string; role: string; backOffice: boolean; compact?: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={compact ? "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium hover:bg-surface" : "flex min-w-16 flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[.8125rem] font-medium whitespace-nowrap hover:bg-surface"}>
        <UserRound className={compact ? "size-5" : "size-6"} strokeWidth={1.7} aria-hidden />{compact ? <span className="hidden max-w-40 truncate sm:inline">{name}</span> : <span className="hidden sm:inline">Mon compte</span>}<span className="sr-only sm:hidden">Mon compte</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5">
        <div className="border-b border-line px-3 pt-1.5 pb-3"><p className="font-semibold">{name}</p><p className="text-sm text-grey">{role}</p></div>
        {[["/compte", "Mon compte", UserRound], ["/commandes", "Mes commandes", ClipboardList], ...(backOffice ? [["/admin", "Back-office", Settings2] as const] : [])].map(([h, l, I]) => { const Icon = I as typeof UserRound; return <DropdownMenuItem key={h as string} render={<Link href={h as string} />} className="gap-3 px-3 py-2.5 text-[.9375rem]"><Icon className="size-4" />{l as string}</DropdownMenuItem>; })}
        <DropdownMenuItem onClick={() => void logoutAction()} className="gap-3 px-3 py-2.5 text-[.9375rem]"><LogOut className="size-4" />Se déconnecter</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
