import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, PageHeader } from "@/components/kit";
import { Panel } from "@/components/order/parts";
import { PasswordForm, Preferences } from "@/components/shop/account";
import { buttonVariants } from "@/components/ui/button";
import { EVENTS } from "@/domain/labels";
import { requireUser } from "@/server/auth/session";
import { withUser } from "@/server/db";
export const metadata: Metadata = { title: "Mon compte" };
const OWN = ["order.status", "order.shipped", "approval.approved", "approval.rejected", "approval.changes_requested", "request.updated"];
export default async function Page() {
  const s = await requireUser(), { prefs, where } = await withUser(s, async (tx) => ({
    prefs: await tx<{ type: string; in_app: boolean; email: boolean }[]>`select type, in_app, email from notification_preferences where user_id = ${s.userId}`,
    where: (await tx<{ region: string | null; agency: string | null; cc: string | null; job: string | null; username: string }[]>`select r.name region, a.name agency, c.code || ' — ' || c.name cc, p.job_title job, p.username from profiles p join memberships m on m.user_id = p.id left join regions r on r.id = m.region_id left join agencies a on a.id = m.agency_id left join cost_centers c on c.id = m.cost_center_id where p.id = ${s.userId} and m.organization_id = ${s.orgId}`)[0] }));
  const types = [...OWN, ...(s.permissions.has("approvals.review") ? ["approval.required"] : []), ...(s.permissions.has("orders.manage") ? ["order.created"] : []), ...(s.permissions.has("stock.manage") ? ["stock.alert"] : []), ...(s.permissions.has("requests.manage") ? ["request.created", "search.no_result"] : [])];
  return (
    <div className="wrap pt-6"><Crumbs items={[["Accueil", "/"], ["Mon compte"]]} /><PageHeader title="Mon compte"><Link href="/commandes" className={buttonVariants({ variant: "outline" })}>Mes commandes</Link><Link href="/favoris" className={buttonVariants({ variant: "outline" })}>Mes favoris</Link></PageHeader>
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <div className="space-y-8"><Panel title="Profil"><dl className="divide-y divide-line">{([["Nom", s.name], ["E-mail", s.email], ["Identifiant", where?.username], ["Fonction", where?.job], ["Rôle", s.roleName], ["Organisation", s.orgName], ["Région", where?.region], ["Agence", where?.agency], ["Centre de coût", where?.cc]] as [string, string | null | undefined][]).filter(([, v]) => v).map(([k, v]) => <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 py-2.5 first:pt-0"><dt className="text-grey">{k}</dt><dd className="font-medium break-words">{v}</dd></div>)}</dl><p className="mt-4 text-sm text-grey">Ces informations sont gérées par votre administrateur.</p></Panel><Panel title="Mot de passe"><PasswordForm /></Panel></div>
        <Panel title="Notifications"><Preferences events={types.map((t) => { const p = prefs.find((x) => x.type === t); return { type: t, label: EVENTS[t]!, inApp: p?.in_app ?? true, email: p?.email ?? true }; })} /></Panel>
      </div></div>
  );
}
