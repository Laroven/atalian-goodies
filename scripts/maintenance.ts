/** Nettoyage quotidien : efface ce qui n'a plus d'utilité (sessions et liens expirés, compteurs d'essais, contenu chiffré des e-mails d'accès). Ne touche jamais aux journaux. Usage : DATABASE_URL_ADMIN=… node scripts/maintenance.ts */
import postgres from "postgres";
const url = process.env.DATABASE_URL_ADMIN;
if (!url) throw new Error("DATABASE_URL_ADMIN est requis");
const sql = postgres(url, { max: 1 });
try {
  const n = async (label: string, q: Promise<{ count: number }>) => console.log(`→ ${label} : ${(await q).count}`);
  await n("compteurs d'essais", sql`delete from rate_events where at < now() - interval '2 days'`);
  await n("sessions expirées", sql`delete from sessions where expires_at < now()`);
  await n("liens expirés", sql`delete from auth_tokens where expires_at < now() - interval '30 days'`);
  await n("e-mails d'accès purgés", sql`update email_outbox set secret_html = null where secret_html is not null and created_at < now() - interval '8 days'`);
} finally { await sql.end(); }
