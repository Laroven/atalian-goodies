import type { Metadata } from "next";
import { DataTable } from "@/components/admin/data-table";
import { MailPreview } from "@/components/admin/mail-preview";
import { RulesForm } from "@/components/admin/rules-form";
import { Badge, Notice, PageHeader } from "@/components/kit";
import { Panel } from "@/components/order/parts";
import { dateTime } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listOutbox, listRules } from "@/server/services/journal";
import { listRoles } from "@/server/services/users";
export const metadata: Metadata = { title: "Notifications" };
const MAIL: Record<string, [string, string]> = { pending: ["En attente", "warn"], sent: ["Envoyé", "ok"], failed: ["Échec", "bad"], captured: ["Capturé, non envoyé", "info"] };
export default async function Page() {
  const s = await requireUser("settings.manage"), [rules, roles, mails] = await Promise.all([listRules(s), listRoles(s), listOutbox(s)]);
  return <><PageHeader title="Notifications" intro="Choisissez quels rôles sont prévenus. La personne concernée par une commande ou une demande l'est toujours." /><Panel title="Qui prévenir ?" className="mb-6"><RulesForm roles={roles.map((r) => ({ key: r.key, name: r.name }))} rules={rules.map((r) => `${r.event}|${r.role}`)} /></Panel>
    <h2 className="mb-3 text-base font-bold">Boîte d&apos;envoi</h2>{mails.some((m) => m.status === "captured") && <Notice className="mb-4">Envoi réel désactivé dans cet environnement : les e-mails sont capturés ici et aucun destinataire ne les reçoit.</Notice>}
    <DataTable caption="Boîte d'envoi" empty="Aucun e-mail." filters={[{ key: "status", label: "Tous les états", options: Object.entries(MAIL).map(([k, v]) => [k, v[0]]) }]} cols={[{ label: "Date", sort: true }, { label: "Destinataire", sort: true }, { label: "Objet", sort: true }, { label: "État", sort: true }, { label: "Aperçu", hide: true, right: true }]} rows={mails.map((m) => ({ id: m.id, tags: { status: m.status }, search: `${m.recipient} ${m.subject}`, sort: [+new Date(m.at), m.recipient, m.subject, m.status], cells: [dateTime(m.at), m.recipient, m.subject, <span key="s"><Badge tone={MAIL[m.status]?.[1]}>{MAIL[m.status]?.[0]}</Badge>{m.error && <span className="block text-sm text-bad">{m.error}</span>}</span>, <div key="p" className="flex justify-end"><MailPreview subject={m.subject} recipient={m.recipient} html={m.html} /></div>] }))} /></>;
}
