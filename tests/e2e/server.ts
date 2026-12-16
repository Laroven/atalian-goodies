/** Prépare la base « atalian_parcours » puis lance le serveur compilé sur le port 3410. */
import { spawn } from "node:child_process";
import { migrate, recreate } from "../../scripts/db.ts";
import { seedDemo } from "../../scripts/seed/demo.ts";
import { seedReference } from "../../scripts/seed/reference.ts";
process.loadEnvFile(".env.local");
for (const k of ["DATABASE_URL_ADMIN", "DATABASE_URL_USER", "DATABASE_URL_SERVICE"]) process.env[k] = process.env[k]!.replace(/\/atalian$/, "/atalian_parcours");
const admin = process.env.DATABASE_URL_ADMIN!;
await recreate(admin); await migrate(admin); await seedReference(admin); await seedDemo(admin);
const { DATABASE_URL_ADMIN: _secret, ...env } = process.env; void _secret;
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3410"], { stdio: "inherit", env: { ...env, NODE_ENV: "production", APP_URL: "http://localhost:3410", STORAGE_DIR: ".data/storage-e2e" } });
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => child.kill(s));
child.on("exit", (c) => process.exit(c ?? 0));
