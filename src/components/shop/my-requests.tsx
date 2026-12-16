import { Inbox } from "lucide-react";
import { REQUEST_STATUS } from "@/domain/labels";
import { longDate, plural } from "@/lib/format";
import type { Session } from "@/server/auth/accounts";
import { listRequests } from "@/server/services/needs";
import { FromMap } from "../kit";
export async function MyRequests({ s, kind }: { s: Session; kind: string }) {
  const rows = (await listRequests(s, true)).filter((r) => r.kind === kind);
  return (
    <section><h2 className="mb-4 text-lg font-bold">Vos demandes</h2>
      {rows.length ? <ul className="space-y-3">{rows.map((r) => <li key={r.id} className="panel p-4"><div className="flex flex-wrap items-start justify-between gap-2"><p className="font-semibold">{r.title}</p><FromMap map={REQUEST_STATUS} value={r.status} /></div><p className="mt-1 text-sm text-grey">Envoyée le {longDate(r.createdAt)}{r.quantity ? `, ${plural(r.quantity, "unité")}` : ""}</p>{r.answer && <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-sm"><strong className="font-semibold">Réponse : </strong>{r.answer}</p>}</li>)}</ul>
        : <p className="flex items-center gap-3 rounded-xl border border-dashed border-input p-5 text-sm text-grey"><Inbox className="size-5 shrink-0" />Aucune demande envoyée. Leur avancement s&apos;affichera ici.</p>}
    </section>
  );
}
