/** Base de développement isolée : une instance PostgreSQL propre au projet, dans .data/pg, sur 127.0.0.1 uniquement. */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";

const ROOT = path.resolve(import.meta.dirname, "..");
const DATA = path.join(ROOT, ".data/pg"), ENV = path.join(ROOT, ".env.local"), PORT = "54330";
const BIN = process.env.PG_BIN ?? ["/opt/homebrew/opt/postgresql@17/bin", "/usr/local/opt/postgresql@17/bin", "/usr/lib/postgresql/17/bin"].find(existsSync) ?? "";
const pg = (cmd: string, args: string[], env = {}) => execFileSync(path.join(BIN, cmd), args, { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, LC_ALL: "C", ...env } }).toString();

function running() { try { pg("pg_ctl", ["status", "-D", DATA]); return true; } catch { return false; } }
function start() {
  if (!existsSync(ENV)) {
    const s = () => randomBytes(18).toString("base64url"), [admin, user, service] = [s(), s(), s()];
    writeFileSync(ENV, readFileSync(path.join(ROOT, ".env.example"), "utf8")
      .replace(/^APP_SECRET=.*$/m, `APP_SECRET=${randomBytes(48).toString("base64")}`)
      .replace(/^DATABASE_URL_USER=.*$/m, `DATABASE_URL_USER=postgres://app_user:${user}@127.0.0.1:${PORT}/atalian`)
      .replace(/^DATABASE_URL_SERVICE=.*$/m, `DATABASE_URL_SERVICE=postgres://app_service:${service}@127.0.0.1:${PORT}/atalian`)
      .replace(/^DATABASE_URL_ADMIN=.*$/m, `DATABASE_URL_ADMIN=postgres://atalian_owner:${admin}@127.0.0.1:${PORT}/atalian`), { mode: 0o600 });
    console.log("→ .env.local créé avec des secrets aléatoires");
  }
  process.loadEnvFile(ENV);
  if (!existsSync(DATA)) {
    if (!BIN) throw new Error("PostgreSQL 17 introuvable (brew install postgresql@17) ou définir PG_BIN");
    mkdirSync(path.dirname(DATA), { recursive: true });
    const pw = path.join(ROOT, ".data/pw");
    writeFileSync(pw, new URL(process.env.DATABASE_URL_ADMIN!).password, { mode: 0o600 });
    pg("initdb", ["-D", DATA, "-U", "atalian_owner", "--auth=scram-sha-256", `--pwfile=${pw}`, "--encoding=UTF8", "--locale=C"]);
    rmSync(pw);
    console.log("→ instance PostgreSQL initialisée dans .data/pg");
  }
  if (!running()) {
    execFileSync(path.join(BIN, "pg_ctl"), ["start", "-w", "-D", DATA, "-l", path.join(ROOT, ".data/pg.log"), "-o", `-p ${PORT} -c listen_addresses=127.0.0.1 -c unix_socket_directories=''`], { stdio: "ignore", env: { ...process.env, LC_ALL: "C" } });
    console.log(`→ PostgreSQL démarré sur 127.0.0.1:${PORT}`);
  }
}

export async function migrate(adminUrl: string) {
  const sql = postgres(adminUrl, { max: 1, onnotice: () => {} });
  try {
    await sql`create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
    const done = new Set((await sql`select name from public.schema_migrations`).map((r) => r.name));
    const dir = path.join(ROOT, "supabase/migrations");
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
      if (done.has(f)) continue;
      await sql.begin(async (tx) => { await tx.unsafe(readFileSync(path.join(dir, f), "utf8")); await tx`insert into public.schema_migrations (name) values (${f})`; });
      console.log("→ migration", f);
    }
    for (const [role, url] of [["app_user", process.env.DATABASE_URL_USER], ["app_service", process.env.DATABASE_URL_SERVICE]] as const)
      if (url) await sql.unsafe(`alter role ${role} password '${new URL(url).password.replaceAll("'", "''")}'`);
  } finally { await sql.end(); }
}

export async function recreate(adminUrl: string) {
  if (process.env.APP_ENV !== "development") throw new Error("Réinitialisation interdite hors développement");
  const u = new URL(adminUrl), name = u.pathname.slice(1);
  if (!/^[a-z_]+$/.test(name) || u.hostname !== "127.0.0.1") throw new Error("Cible refusée");
  u.pathname = "/postgres";
  const sql = postgres(u.toString(), { max: 1, onnotice: () => {} });
  try { await sql.unsafe(`drop database if exists ${name} with (force)`); await sql.unsafe(`create database ${name}`); } finally { await sql.end(); }
}

if (import.meta.main) {
  const cmd = process.argv[2];
  if (cmd === "stop") { if (running()) pg("pg_ctl", ["stop", "-D", DATA, "-m", "fast"]); console.log("→ PostgreSQL arrêté"); }
  else {
    start();
    const admin = process.env.DATABASE_URL_ADMIN!;
    if (cmd === "reset") await recreate(admin);
    if (cmd === "reset" || cmd === "migrate") await migrate(admin);
    if (cmd === "reset" || cmd === "seed") {
      const { seedReference } = await import("./seed/reference.ts");
      const { seedDemo } = await import("./seed/demo.ts");
      await seedReference(admin);
      await seedDemo(admin);
    }
  }
}
