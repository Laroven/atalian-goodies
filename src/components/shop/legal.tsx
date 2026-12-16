import { requireUser } from "@/server/auth/session";
import { loadContent } from "@/server/services/settings";
import { Crumbs, Notice, PageHeader } from "../kit";
/** Textes juridiques : saisis en back-office. Tant qu'ils ne le sont pas, la page liste ce qui doit être fourni, sans inventer de contenu. */
export async function Legal({ block, title, todo }: { block: string; title: string; todo: string[] }) {
  const s = await requireUser(), [c] = await loadContent(s, block);
  return (
    <div className="wrap pt-6"><Crumbs items={[["Accueil", "/"], [title]]} /><PageHeader title={title} />
      {c!.body ? <div className="max-w-prose leading-relaxed whitespace-pre-line">{c!.body}</div> : <div className="max-w-2xl"><Notice tone="warn">Texte à compléter et à faire valider avant l&apos;ouverture de la plateforme.</Notice><h2 className="mt-8 mb-3 text-lg font-bold">Informations à fournir</h2><ul className="list-disc space-y-1.5 pl-5">{todo.map((t) => <li key={t}>{t}</li>)}</ul></div>}</div>
  );
}
