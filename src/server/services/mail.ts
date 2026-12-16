import "server-only";
import type { Tx } from "../db";
import { encrypt } from "../auth/crypto";
import { env } from "../env";

type Mail = { orgId: string | null; to: string; template: string; dedupeKey: string; subject: string; title: string; body: string; cta?: { label: string; href: string } };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function renderMail(m: Pick<Mail, "title" | "body" | "cta">) {
  const base = env().APP_URL;
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#F5F6F8;font-family:Inter,Arial,sans-serif;color:#14283A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;border-top:4px solid #EC732C">
<tr><td style="padding:28px 32px 0;font-size:13px;letter-spacing:.04em;color:#4C575F">ATALIAN · Plateforme goodies</td></tr>
<tr><td style="padding:12px 32px 0;font-size:22px;font-weight:700;line-height:1.3">${esc(m.title)}</td></tr>
<tr><td style="padding:12px 32px 0;font-size:15px;line-height:1.6;color:#4C575F">${esc(m.body)}</td></tr>
${m.cta ? `<tr><td style="padding:24px 32px 0"><a href="${esc(base + m.cta.href)}" style="display:inline-block;background:#B94D0D;color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:8px">${esc(m.cta.label)}</a></td></tr>` : ""}
<tr><td style="padding:28px 32px;font-size:12px;line-height:1.5;color:#4C575F">Message automatique envoyé par la plateforme de commande opérée par Fanystyle.</td></tr>
</table></td></tr></table></body></html>`;
}

/**
 * Dépose un e-mail dans la boîte d'envoi, dans la transaction métier. La clé de déduplication empêche tout doublon.
 * Seul le transport « capture » existe aujourd'hui : le message est consultable en back-office et n'est envoyé à personne.
 */
/** Modèles dont le lien ouvre un accès : le contenu lisible est masqué, l'original est chiffré pour le seul service d'envoi. */
const SECRET = ["invite", "reset"];
export async function sendMail(tx: Tx, m: Mail) {
  const secret = SECRET.includes(m.template), html = renderMail(m);
  const shown = secret ? renderMail({ ...m, cta: undefined, body: `${m.body} [Lien d'accès personnel masqué]` }) : html;
  await tx`insert into email_outbox (organization_id, dedupe_key, recipient, template, subject, html, secret_html, status, attempts, sent_at)
    values (${m.orgId}, ${m.dedupeKey}, ${m.to}, ${m.template}, ${m.subject}, ${shown}, ${secret ? encrypt(html, env().APP_SECRET) : null}, 'captured', 1, now())
    on conflict (dedupe_key) do nothing`;
}
