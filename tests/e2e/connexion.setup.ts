import { expect, test } from "@playwright/test";
import { DEMO_PASSWORD } from "../../scripts/seed/demo-accounts.ts";
import { ROLES, state } from "./helpers";
for (const role of ROLES) test(`connexion ${role}`, async ({ page }) => {
  await page.goto("/connexion");
  await page.getByLabel(/identifiant/i).first().fill(role);
  await page.locator("input[type=password]").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: /se connecter/i }).click();
  await expect(page).not.toHaveURL(/connexion/);
  await page.context().storageState({ path: state(role) });
});
