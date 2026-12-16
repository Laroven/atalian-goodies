import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test, type Page } from "@playwright/test";
import { state, watch, type Role } from "./helpers";
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const SHOP = ["/", "/catalogue", "/catalogue?q=carnet", "/produits/t-shirt", "/produits/kakemono-roll-up", "/kits-de-bienvenue", "/supports-de-communication", "/personnalisation", "/produit-manquant", "/favoris", "/panier", "/commandes", "/compte", "/notifications", "/aide", "/confidentialite", "/mentions-legales"];
const ADMIN = ["/admin", "/admin/statistiques", "/admin/commandes", "/admin/commandes/CMD-2026-00072", "/admin/validations", "/admin/livraisons", "/admin/facturation", "/admin/produits", "/admin/produits/nouveau", "/admin/produits/import", "/admin/variantes", "/admin/tarifs", "/admin/kits", "/admin/stocks", "/admin/reapprovisionnements", "/admin/demandes", "/admin/recherches", "/admin/utilisateurs", "/admin/roles", "/admin/regions", "/admin/notifications", "/admin/contenus", "/admin/parametres", "/admin/journal", "/admin/modes-de-livraison"];
/** axe est injecté par le protocole de débogage : la politique de sécurité de l'application reste active. */
async function axe(page: Page) {
  await page.evaluate(AXE);
  return page.evaluate(async () => { const r = await (window as unknown as { axe: { run: (d: Document, o: object) => Promise<{ violations: { id: string; impact: string; nodes: { target: string[]; failureSummary: string }[] }[] }> } }).axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }); return r.violations.map((v) => `${v.id} (${v.impact}) ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" ; ")} ${v.nodes[0]!.failureSummary.slice(0, 180)}`); });
}
for (const [role, pages] of [["collaborateur", SHOP], ["admin.fanystyle", ADMIN]] as [Role, string[]][]) test.describe(role, () => {
  test.use({ storageState: state(role) });
  for (const url of pages) test(`${url} : console, accessibilité et largeurs`, async ({ page }) => {
    const errors = watch(page);
    await page.goto(url, { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();
    expect.soft(await axe(page), "accessibilité").toEqual([]);
    for (const width of [375, 820, 1440]) { await page.setViewportSize({ width, height: 900 }); expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `débordement à ${width}px`).toBeLessThanOrEqual(0); }
    expect(errors, "console").toEqual([]);
  });
});
test("connexion : accessible et utilisable au clavier", async ({ page }) => {
  await page.goto("/connexion"); expect(await axe(page)).toEqual([]);
  await page.locator("input:visible").first().focus(); await page.keyboard.type("inconnu"); await page.keyboard.press("Tab"); await page.keyboard.type("mauvais-mot-de-passe"); await page.keyboard.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: /incorrect/i }).first()).toBeVisible();
});
test.describe("clavier", () => {
  test.use({ storageState: state("admin.fanystyle") });
  test("lien d'évitement et fenêtre modale", async ({ page }) => {
    await page.goto("/admin/regions", { waitUntil: "networkidle" });
    await page.keyboard.press("Tab"); await expect(page.getByRole("link", { name: "Aller au contenu" })).toBeFocused();
    const open = page.getByRole("button", { name: /^Ajouter/ }); await open.focus(); await page.keyboard.press("Enter");
    const d = page.getByRole("dialog"); await expect(d).toBeVisible(); await page.waitForTimeout(400); expect(await axe(page)).toEqual([]);
    for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
    expect(await d.evaluate((e) => e.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape"); await expect(d).toBeHidden(); await expect(open).toBeFocused();
  });
  test("quitter un produit modifié demande confirmation", async ({ page }) => {
    await page.goto("/admin/produits/nouveau", { waitUntil: "networkidle" });
    await page.getByLabel("Nom", { exact: true }).fill("Essai"); await page.getByRole("link", { name: "Commandes", exact: true }).first().click();
    const d = page.getByRole("dialog"); await expect(d.getByText("Quitter sans enregistrer ?")).toBeVisible();
    await d.getByRole("button", { name: "Continuer la saisie" }).click(); await expect(page.getByLabel("Nom", { exact: true })).toHaveValue("Essai");
    await page.getByRole("link", { name: "Commandes", exact: true }).first().click(); await d.getByRole("button", { name: "Quitter sans enregistrer" }).click(); await expect(page).toHaveURL(/admin\/commandes/);
  });
  test("une erreur de saisie place le focus sur le champ, en français", async ({ page }) => {
    await page.goto("/admin/stocks", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Mouvement/ }).first().click(); const d = page.getByRole("dialog");
    await d.getByLabel("Type").selectOption("issue"); await d.getByRole("button", { name: "Enregistrer" }).click();
    await expect(d.getByText("Indiquez un nombre.").first()).toBeVisible(); await expect(d.getByLabel("Quantité")).toBeFocused();
  });
  test("liste des alertes de stock : ruptures et stocks bas", async ({ page }) => {
    await page.goto("/admin", { waitUntil: "networkidle" }); const tile = page.getByRole("link", { name: /sous le seuil/ }), n = Number((await tile.innerText()).match(/\d+/)![0]);
    await tile.click(); await page.waitForURL(/etat=alerte/); await expect(page.getByRole("status").filter({ hasText: `${n} ligne` })).toBeVisible();
  });
});
test.describe("clavier en boutique", () => {
  test.use({ storageState: state("collaborateur") });
  test("le focus reste sur le filtre et suit le retour arrière", async ({ page }) => {
    await page.goto("/catalogue", { waitUntil: "networkidle" });
    const box = page.getByLabel("Masquer les ruptures"); await box.focus(); await page.keyboard.press("Space"); await page.waitForURL(/dispo=1/); await page.waitForTimeout(300);
    await expect(box).toBeFocused(); await expect(box).toBeChecked();
    await page.goBack(); await expect(page).not.toHaveURL(/dispo/); await expect(box).not.toBeChecked();
  });
  test("le focus revient sur le bouton après un ajout au panier", async ({ page }) => {
    await page.goto("/catalogue", { waitUntil: "networkidle" });
    const add = page.getByRole("button", { name: /^Ajouter \d+.*au panier$/ }).first(); await add.focus(); await page.keyboard.press("Enter");
    await expect(page.locator("[data-sonner-toast]").first()).toBeVisible(); await expect(add).toBeFocused();
    await page.goto("/panier", { waitUntil: "networkidle" }); const more = page.getByRole("button", { name: /^Augmenter/ }).first(); await more.focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(800); await expect(more).toBeFocused();
    for (let i = 0; i < 5 && (await page.getByRole("button", { name: /^Retirer/ }).count()); i++) { await page.getByRole("button", { name: /^Retirer/ }).first().click(); await page.waitForTimeout(700); }
  });
});
