import { Bell, Heart, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/kit";
import { AccountMenu, MainNav, MobileNav } from "@/components/shop/nav";
import { SearchBox } from "@/components/shop/search-box";
import { canAccessBackOffice } from "@/domain/permissions";
import { requireUser } from "@/server/auth/session";
import { withUser } from "@/server/db";
import { getSetting } from "@/server/services/settings";

const HeaderLink = ({ href, label, count, icon: I, hideOnMobile }: { href: string; label: string; count?: number; icon: typeof Bell; hideOnMobile?: boolean }) => (
  <Link href={href} className={`relative min-w-11 flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[.8125rem] font-medium whitespace-nowrap hover:bg-surface sm:min-w-16 ${hideOnMobile ? "hidden sm:flex" : "flex"}`}>
    <span className="relative"><I className="size-6" strokeWidth={1.7} aria-hidden />{!!count && <span className="tnum absolute -top-1.5 -right-2.5 grid h-[1.15rem] min-w-[1.15rem] place-items-center rounded-full bg-orange-deep px-1 text-[.6875rem] leading-none font-bold text-white">{count > 99 ? "99+" : count}</span>}</span>
    <span className="sr-only sm:not-sr-only">{label}</span>{!!count && <span className="sr-only">({count})</span>}
  </Link>
);
export default async function ShopLayout({ children }: LayoutProps<"/">) {
  const s = await requireUser();
  const [n, support] = await withUser(s, async (tx) => [(await tx<{ cart: number; unread: number }[]>`select (select count(*)::int from cart_items) cart, (select count(*)::int from notifications where read_at is null) unread`)[0]!, await getSetting(tx, s.orgId, "support")] as const);
  const backOffice = canAccessBackOffice(s.permissions);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#contenu" className="sr-only z-50 rounded-lg bg-night px-4 py-2 text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3">Aller au contenu</a>
      <header className="sticky top-0 z-30 border-b border-line bg-white lg:border-0">
        <div className="wrap flex flex-wrap items-center gap-x-2 py-2.5 sm:gap-x-4 lg:flex-nowrap lg:gap-x-10 lg:py-3">
          <MobileNav backOffice={backOffice} />
          <Link href="/" className="flex shrink-0 items-center gap-4 rounded-md">
            <Logo className="h-9 sm:h-12" />
            <span className="hidden border-l border-line pl-4 leading-tight whitespace-nowrap xl:block"><span className="block font-heading font-bold">Plateforme Goodies</span><span className="text-sm text-grey">Espace collaborateurs</span></span><span className="sr-only">, retour à l&apos;accueil</span>
          </Link>
          <div className="order-last mt-2.5 w-full min-w-0 lg:order-none lg:mx-auto lg:mt-0 lg:w-auto lg:max-w-2xl lg:flex-1"><Suspense><SearchBox /></Suspense></div>
          <div className="ml-auto flex shrink-0 items-center sm:gap-1 lg:ml-0">
            <HeaderLink href="/favoris" label="Favoris" icon={Heart} hideOnMobile />
            <HeaderLink href="/notifications" label="Notifications" count={n.unread} icon={Bell} />
            <AccountMenu name={s.name} role={s.roleName} backOffice={backOffice} />
            <HeaderLink href="/panier" label="Panier" count={n.cart} icon={ShoppingCart} />
          </div>
        </div>
        <MainNav />
      </header>
      <main id="contenu" className="flex-1">{children}</main>
      <footer className="mt-20 border-t border-line bg-surface">
        <div className="wrap grid gap-8 py-10 text-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div><Logo className="h-11" /><p className="mt-4 max-w-xs text-grey">Commande de goodies et supports de communication, réservée aux équipes ATALIAN. Plateforme opérée par Fanystyle.</p></div>
          {([["Commander", [["/catalogue", "Catalogue"], ["/kits-de-bienvenue", "Kits de bienvenue"], ["/supports-de-communication", "Supports de communication"], ["/produit-manquant", "Un produit manque ?"]]], ["Mon espace", [["/commandes", "Mes commandes"], ["/favoris", "Mes favoris"], ["/compte", "Mon compte"], ...(backOffice ? [["/admin", "Back-office"]] : [])]], ["Assistance", [["/aide", "Aide et contact"], ["/confidentialite", "Confidentialité"], ["/mentions-legales", "Mentions légales"]]]] as [string, [string, string][]][]).map(([t, ls]) => (
            <nav key={t} aria-label={t}><p className="font-heading font-semibold">{t}</p><ul className="mt-2">{ls.map(([h, l]) => <li key={h}><Link href={h} className="inline-block py-1.5 text-grey underline-offset-4 hover:text-night hover:underline">{l}</Link></li>)}</ul>{t === "Assistance" && <p className="mt-1.5 break-words text-grey">{support.email}</p>}</nav>
          ))}
        </div>
      </footer>
    </div>
  );
}
