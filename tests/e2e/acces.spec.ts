import { expect, test } from "@playwright/test";
import { CLIENTS, state, type Role } from "./helpers";

test.describe("sans connexion", () => {
  test("toutes les pages renvoient vers la connexion", async ({ page }) => {
    for (const u of ["/", "/catalogue", "/produits/t-shirt", "/panier", "/commandes", "/admin", "/admin/produits", "/bon-de-livraison/CMD-2026-00001"]) { await page.goto(u); await expect(page, u).toHaveURL(/\/connexion/); }
  });
  test("aucune API ne répond, même avec un cookie inventé", async ({ request }) => {
    for (const cookie of ["", "atl_session=invente"]) for (const u of ["/api/suggestions?q=stylo", "/api/exports/commandes?format=csv", "/api/exports/produits?format=xlsx", "/api/files/00000000-0000-4000-8000-000000000000", "/api/media/demo/products/t-shirt--blanc--main.webp"]) {
      const r = await request.get(u, { headers: cookie ? { cookie } : {} });
      expect([401, 403, 404], `${u} ${cookie}`).toContain(r.status());
    }
  });
});

/** Ouvertures attendues par rôle ; toute autre page du back-office doit être introuvable. */
const ALL = ["statistiques", "commandes", "validations", "livraisons", "facturation", "produits", "categories", "variantes", "tarifs", "kits", "criteres-rse", "stocks", "reapprovisionnements", "fournisseurs", "demandes", "recherches", "utilisateurs", "roles", "regions", "agences", "centres-de-cout", "adresses", "entites-juridiques", "notifications", "contenus", "parametres", "journal", "entrepots"];
const OPEN: Partial<Record<Role, string[]>> = {
  collaborateur: [], regional: ["statistiques", "commandes", "utilisateurs"], communication: ["validations", "contenus"],
  "admin.atalian": ["statistiques", "commandes", "validations", "livraisons", "facturation", "produits", "criteres-rse", "recherches", "utilisateurs", "roles", "regions", "agences", "centres-de-cout", "adresses", "entites-juridiques", "journal"],
  "logistique.fanystyle": ["commandes", "validations", "livraisons", "stocks", "reapprovisionnements", "fournisseurs", "entrepots"], "facturation.fanystyle": ["statistiques", "commandes", "validations", "livraisons", "facturation"], "admin.fanystyle": ALL,
};
for (const [role, open] of Object.entries(OPEN) as [Role, string[]][]) test.describe(role, () => {
  test.use({ storageState: state(role) });
  test("accès du back-office conformes au rôle", async ({ page }) => {
    for (const m of ALL) {
      await page.goto(`/admin/${m}`);
      const refused = page.getByText("Page introuvable").first(), title = page.locator("main h1").first();
      await expect(refused.or(title).first(), m).toBeVisible();
      expect(await refused.isVisible(), `${role} → ${m}`).toBe(!open.includes(m));
    }
  });
});
for (const role of CLIENTS) test.describe(`confidentialité ${role}`, () => {
  test.use({ storageState: state(role) });
  test("ni fournisseur, ni coût d'achat dans les pages et exports", async ({ page }) => {
    for (const u of ["/", "/catalogue", "/produits/t-shirt", "/admin", "/admin/produits", "/admin/journal", "/admin/commandes/CMD-2026-00010", "/admin/statistiques"]) {
      await page.goto(u, { waitUntil: "networkidle" });
      expect((await page.content()).match(/Fournisseur Démo|Atelier Démo|purchase_price|prix d'achat|marge/i), `${role} ${u}`).toBeNull();
    }
    for (const t of ["produits", "stocks"]) expect((await page.request.get(`/api/exports/${t}?format=csv`)).status()).toBe(404);
  });
});
test.describe("cloisonnement des commandes", () => {
  test.use({ storageState: state("collaborateur") });
  test("un collaborateur n'ouvre pas la commande d'un autre", async ({ page }) => {
    await page.goto("/commandes"); const own = (await page.locator("a[href^='/commandes/CMD']").evaluateAll((l) => l.map((x) => x.getAttribute("href")))).filter(Boolean);
    expect(own.length).toBeGreaterThan(0);
    let tested = 0;
    for (let n = 60; n <= 75; n++) { const u = `/commandes/CMD-2026-000${n}`; if (own.includes(u)) continue; await page.goto(u); await expect(page.getByText("Page introuvable").first(), u).toBeVisible(); if (++tested === 5) break; }
    expect((await page.request.get("/api/exports/commandes?format=csv")).status()).toBe(404);
  });
});
