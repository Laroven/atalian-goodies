"use client";
import { Bell, Boxes, Building2, ChartColumn, CircleCheckBig, ClipboardList, Euro, Factory, FileText, FolderTree, Gauge, Gift, History, Inbox, Landmark, Leaf, Map, MapPin, Menu, Package, PackagePlus, Receipt, SearchX, Settings, ShieldCheck, SwatchBook, Tag, Truck, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { Module } from "@/domain/admin-nav";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "../ui/sheet";

const ICONS: Record<string, LucideIcon> = { gauge: Gauge, chart: ChartColumn, orders: ClipboardList, check: CircleCheckBig, truck: Truck, receipt: Receipt, box: Package, folder: FolderTree, swatch: SwatchBook, euro: Euro, gift: Gift, leaf: Leaf, warehouse: Boxes, refill: PackagePlus, factory: Factory, inbox: Inbox, searchx: SearchX, users: Users, shield: ShieldCheck, map: Map, building: Building2, tag: Tag, pin: MapPin, landmark: Landmark, bell: Bell, text: FileText, settings: Settings, history: History };
type Groups = { group: string; items: Module[] }[];
export function SideNav({ groups, counts, onNavigate }: { groups: Groups; counts: Record<string, number>; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Back-office" className="space-y-5 px-3 py-4">
      {groups.map((g) => (
        <div key={g.group}><p className="mb-1 px-3 text-[.8125rem] text-grey">{g.group}</p><ul className="space-y-0.5">
          {g.items.map((m) => { const I = ICONS[m.icon]!, on = m.href === "/admin" ? path === m.href : [m.href, ...(m.match ?? [])].some((h) => path === h || path.startsWith(h + "/")), n = counts[m.href]; return (
            <li key={m.href}><Link href={m.href} onClick={onNavigate} aria-current={on ? "page" : undefined} className="flex min-h-9 items-center gap-3 rounded-lg px-3 py-1.5 text-[.9375rem] text-night hover:bg-surface aria-[current]:bg-night aria-[current]:font-medium aria-[current]:text-white"><I className="size-[1.1rem] shrink-0 opacity-80" strokeWidth={1.8} /><span className="flex-1 leading-tight">{m.label}</span>{!!n && <span className="tnum rounded-full bg-orange-deep px-1.5 text-xs leading-5 font-bold text-white">{n}</span>}</Link></li>); })}
        </ul></div>))}
    </nav>
  );
}
export function MobileSide(p: { groups: Groups; counts: Record<string, number> }) {
  const [open, setOpen] = useState(false);
  return <Sheet open={open} onOpenChange={setOpen}><SheetTrigger aria-label="Ouvrir le menu" className="grid size-11 place-items-center rounded-lg hover:bg-surface lg:hidden"><Menu className="size-6" /></SheetTrigger><SheetContent side="left" className="w-[86vw] max-w-xs gap-0 overflow-y-auto p-0"><SheetTitle className="px-6 pt-5 font-heading text-lg font-bold">Back-office</SheetTitle><SideNav {...p} onNavigate={() => setOpen(false)} /></SheetContent></Sheet>;
}
