"use client";
import Link from "next/link";
import { cn } from "cn";
import { markReadAction } from "@/app/(boutique)/actions";
import { dateTime } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { Button } from "../ui/button";

export type Notif = { id: string; title: string; body: string | null; link: string | null; readAt: Date | null; createdAt: Date };
export function NotificationList({ rows }: { rows: Notif[] }) {
  const a = useAction(markReadAction), unread = rows.some((r) => !r.readAt);
  return (
    <>
      {unread && <div className="mb-4 flex justify-end"><Button variant="outline" size="sm" disabled={a.pending} onClick={() => a.run("all")}>Tout marquer comme lu</Button></div>}
      <ul className="panel divide-y divide-line overflow-hidden">{rows.map((n) => (
        <li key={n.id} className={cn("relative flex gap-4 px-5 py-4 hover:bg-surface", !n.readAt && "bg-orange-tint/60")}><span aria-hidden className={cn("mt-2 size-2 shrink-0 rounded-full", n.readAt ? "bg-line" : "bg-orange-deep")} />
          <div className="min-w-0 flex-1"><p className={cn("font-medium", !n.readAt && "font-semibold")}>{n.link ? <Link href={n.link} onClick={() => { if (!n.readAt) a.run(n.id); }} className="after:absolute after:inset-0">{n.title}</Link> : n.title}{!n.readAt && <span className="sr-only"> (non lue)</span>}</p>{n.body && <p className="text-sm text-grey">{n.body}</p>}</div><time className="text-sm whitespace-nowrap text-grey">{dateTime(n.createdAt)}</time></li>))}</ul>
    </>
  );
}
