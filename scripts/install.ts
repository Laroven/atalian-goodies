/**
 * Installation d'une base neuve, sans aucune donnée de démonstration : migrations, référentiel, organisations et premier administrateur Fanystyle.
 * À lancer depuis un poste d'administration, variables fournies par l'environnement (jamais .env.local) :
 *   APP_URL=… DATABASE_URL_ADMIN=… DATABASE_URL_USER=… DATABASE_URL_SERVICE=… node scripts/install.ts "prenom.nom@exemple.fr" "Prénom Nom"
 * Relançable : sans arguments, applique seulement les migrations et le référentiel.
 */
import postgres from "postgres";
import { newToken, sha256 } from "../src/server/auth/crypto.ts";
import { migrate } from "./db.ts";
import { organizationDefaults, seedReference } from "./seed/reference.ts";

export async function createFirstAdmin(url: string, email: string, name: string): Promise<string> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || name.trim().length < 2) throw new Error("Adresse e-mail et nom complet attendus");
  const sql = postgres(url, { max: 1 }), token = newToken();
  try {
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtext('atalian:install'))`;
      const [taken] = await tx`select 1 from memberships m join roles r on r.id = m.role_id join profiles p on p.id = m.user_id where r.key = 'fanystyle_admin' and p.status <> 'disabled'`;
      if (taken) throw new Error("Un administrateur existe déjà : invitez les suivants depuis le back-office");
      const org = async (n: string, slug: string, kind: string) => (await tx`insert into organizations (name, slug, kind) values (${n}, ${slug}, ${kind}) on conflict (slug) do update set name = excluded.name returning id`)[0]!.id as string;
      const client = await org("ATALIAN", "atalian", "client"), provider = await org("Fanystyle", "fanystyle", "provider");
      await organizationDefaults(tx, client);
      const [u] = await tx`insert into profiles (organization_id, email, username, full_name) values (${provider}, ${email.toLowerCase()}, ${email.toLowerCase()}, ${name.trim()}) returning id`;
      await tx`insert into memberships (user_id, organization_id, role_id) select ${u!.id}, ${client}, id from roles where key = 'fanystyle_admin'`;
      await tx`insert into auth_tokens (kind, token_hash, user_id, expires_at) values ('invite', ${sha256(token)}, ${u!.id}, now() + interval '24 hours')`;
      await tx`insert into audit_logs (organization_id, actor_label, action, entity, entity_id) values (${client}, 'Installation', 'user.invited', 'profile', ${u!.id})`;
    });
  } finally { await sql.end(); }
  return token;
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL_ADMIN, [email, name] = process.argv.slice(2);
  if (!url || !process.env.APP_URL) throw new Error("APP_URL et DATABASE_URL_ADMIN sont requis");
  await migrate(url); await seedReference(url);
  if (email) console.log(`\nLien d'activation, valable 24 h, à usage unique et à ne transmettre qu'à cette personne :\n${new URL(`/invitation/${await createFirstAdmin(url, email, name ?? "")}`, process.env.APP_URL)}`);
}
