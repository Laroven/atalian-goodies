import { migrate, recreate } from "../scripts/db.ts";
import { seedDemo } from "../scripts/seed/demo.ts";
import { seedReference } from "../scripts/seed/reference.ts";

export default async function setup() {
  process.loadEnvFile(".env.local");
  const admin = process.env.DATABASE_URL_ADMIN!.replace(/\/atalian$/, "/atalian_test");
  await recreate(admin);
  await migrate(admin);
  await seedReference(admin);
  await seedDemo(admin);
}
