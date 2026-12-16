import { Bell } from "lucide-react";
import type { Metadata } from "next";
import { Crumbs, Empty, PageHeader } from "@/components/kit";
import { NotificationList, type Notif } from "@/components/shop/notifications";
import { requireUser } from "@/server/auth/session";
import { withUser } from "@/server/db";
export const metadata: Metadata = { title: "Notifications" };
export default async function Page() {
  const s = await requireUser(), rows = await withUser(s, (tx) => tx<Notif[]>`select id, title, body, link, read_at "readAt", created_at "createdAt" from notifications where user_id = ${s.userId} order by created_at desc limit 100`);
  return <div className="wrap pt-6"><Crumbs items={[["Accueil", "/"], ["Notifications"]]} /><PageHeader title="Notifications" />{rows.length ? <div className="max-w-4xl"><NotificationList rows={[...rows]} /></div> : <Empty icon={Bell} title="Aucune notification">Les étapes de vos commandes et demandes apparaîtront ici.</Empty>}</div>;
}
