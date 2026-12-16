import { Bell, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MobileSide, SideNav } from "@/components/admin/sidebar";
import { Logo } from "@/components/kit";
import { AccountMenu } from "@/components/shop/nav";
import { visibleModules } from "@/domain/admin-nav";
import { canAccessBackOffice } from "@/domain/permissions";
import { requireUser } from "@/server/auth/session";
import { withUser } from "@/server/db";

export const metadata: Metadata = { title: { default: "Back-office", template: "%s · Back-office ATALIAN" } };
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const s = await requireUser();
  if (!canAccessBackOffice(s.permissions)) notFound();
  const groups = visibleModules(s.permissions), reviewer = s.permissions.has("approvals.review"), composer = s.permissions.has("artwork.prepare");
  const [n] = await withUser(s, (tx) => tx<{ unread: number; approvals: number; requests: number; gaps: number }[]>`select (select count(*)::int from notifications where read_at is null) unread,
    (select count(*)::int from approval_requests a join artwork_versions v on v.id = a.current_version_id where a.status = 'pending' and v.file_id is ${reviewer ? tx`not null` : tx`null`}) approvals, (select count(*)::int from product_requests where status = 'new') requests, (select count(*)::int from search_gaps where status = 'new') gaps`);
  const counts = { ...(reviewer || composer ? { "/admin/validations": n!.approvals } : {}), "/admin/demandes": n!.requests, "/admin/recherches": n!.gaps };
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <a href="#contenu" className="sr-only z-50 rounded-lg bg-night px-4 py-2 text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3">Aller au contenu</a>
      <aside className="hidden border-r border-line bg-white lg:block"><div className="sticky top-0 flex max-h-dvh flex-col"><Link href="/admin" className="mx-6 my-4 w-fit" aria-label="Back-office ATALIAN"><Logo className="h-11" /></Link><div className="overflow-y-auto border-t border-line pb-6"><SideNav groups={groups} counts={counts} /></div></div></aside>
      <div className="min-w-0 bg-surface/60">
        <header className="sticky top-0 z-30 flex items-center gap-1 border-b border-line bg-white px-3 py-2 sm:px-6"><MobileSide groups={groups} counts={counts} /><Link href="/admin" className="lg:hidden"><Logo className="h-9" /></Link>
          <Link href="/" className="ml-auto flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-surface lg:ml-0"><Store className="size-5" strokeWidth={1.7} /><span className="hidden sm:inline">Voir la boutique</span><span className="sr-only sm:hidden">Voir la boutique</span></Link>
          <Link href="/notifications" className="relative rounded-lg p-2.5 hover:bg-surface lg:ml-auto" aria-label={`Notifications${n!.unread ? `, ${n!.unread} non lues` : ""}`}><Bell className="size-5" strokeWidth={1.7} />{n!.unread > 0 && <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full border-2 border-white bg-orange-deep" />}</Link><AccountMenu name={s.name} role={s.roleName} backOffice compact /></header>
        <main id="contenu" className="mx-auto max-w-[94rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
