import { expect, test, type Browser } from "@playwright/test";
import { state, toast, type Role } from "./helpers";
test.describe.configure({ mode: "serial" });
const as = async (b: Browser, r: Role) => (await b.newContext({ storageState: state(r), viewport: { width: 1440, height: 900 }, locale: "fr-FR" })).newPage();
let number = "";

test("le collaborateur commande un t-shirt et un kakémono personnalisé", async ({ browser }) => {
  const p = await as(browser, "collaborateur");
  await p.goto("/produits/t-shirt", { waitUntil: "networkidle" });
  await p.getByRole("textbox", { name: /taille L$/ }).fill("10"); await p.keyboard.press("Tab");
  await p.getByRole("button", { name: "Ajouter au panier" }).click(); await toast(p, /ajouté au panier/);
  await p.goto("/produits/kakemono-roll-up", { waitUntil: "networkidle" });
  await p.getByLabel("Titre de la demande").fill("Salon régional"); await p.getByLabel("Message à faire figurer").fill("Rejoignez-nous");
  await p.getByRole("button", { name: "Ajouter au panier" }).click(); await toast(p, /ajouté au panier/);
  await p.goto("/panier"); await p.getByRole("link", { name: "Passer commande" }).click(); await p.waitForURL("**/commande");
  await p.getByRole("button", { name: "Confirmer la commande" }).click(); await p.waitForURL("**/commandes/CMD-*");
  number = p.url().match(/CMD-[\d-]+/)![0];
  await expect(p.getByText("En attente de validation communication").first()).toBeVisible();
});
test("la communication demande une modification motivée", async ({ browser }) => {
  const p = await as(browser, "communication");
  await p.goto("/admin/validations"); await p.getByRole("row", { name: new RegExp(number) }).getByRole("link").click(); await p.waitForURL(/validations\/.+/);
  await p.getByRole("button", { name: "Refuser" }).click(); await p.getByRole("dialog").getByRole("button", { name: "Confirmer le refus" }).click(); await expect(p.getByText(/commentaire est obligatoire/).first()).toBeVisible();
  await p.getByRole("dialog").getByLabel("Motif transmis au demandeur").fill("Merci d'ajouter la date du salon."); await p.getByRole("dialog").getByRole("button", { name: "Demander une modification" }).click(); await toast(p, /Décision enregistrée/);
});
test("le collaborateur dépose une nouvelle version", async ({ browser }) => {
  const p = await as(browser, "collaborateur");
  await p.goto(`/commandes/${number}`); await expect(p.getByText("Merci d'ajouter la date du salon.").first()).toBeVisible();
  await p.getByRole("button", { name: "Déposer une nouvelle version" }).click(); await p.getByRole("dialog").getByLabel("Message à faire figurer").fill("Rejoignez-nous le 12 mars");
  await p.getByRole("button", { name: "Envoyer en validation" }).click(); await toast(p, /Nouvelle version envoyée/);
});
test("sans visuel l'accord est impossible ; le graphisme dépose le sien", async ({ browser }) => {
  const c = await as(browser, "communication"); await c.goto("/admin/validations"); await c.getByRole("row", { name: new RegExp(number) }).getByRole("link").click();
  await expect(c.getByRole("button", { name: "Approuver le visuel" })).toBeDisabled();
  const p = await as(browser, "graphisme.fanystyle"); await p.goto("/admin/validations"); await p.getByRole("row", { name: new RegExp(number) }).getByRole("link").click();
  await p.getByRole("button", { name: "Déposer le visuel" }).click(); await p.getByLabel("Fichier du visuel").setInputFiles("storage/demo/artworks/kakemono-forum-emploi.png");
  await p.getByRole("button", { name: "Envoyer en validation" }).click(); await toast(p, /Version envoyée/);
});
test("la production est impossible avant l'accord, puis la communication approuve", async ({ browser }) => {
  const a = await as(browser, "admin.fanystyle"); await a.goto(`/admin/commandes/${number}`);
  const options = await a.getByLabel(/Nouveau statut de Kakémono/).locator("option").allInnerTexts().catch(() => []);
  expect(options.join()).not.toMatch(/production|Validée/i);
  const p = await as(browser, "communication"); await p.goto("/admin/validations"); await p.getByRole("row", { name: new RegExp(number) }).getByRole("link").click();
  await expect(p.getByText("Version 3", { exact: false }).first()).toBeVisible(); await p.getByRole("button", { name: "Approuver le visuel" }).click(); await toast(p, /Décision enregistrée/);
});
test("Fanystyle prépare, expédie partiellement puis livre", async ({ browser }) => {
  test.slow();
  const p = await as(browser, "admin.fanystyle"); await p.goto(`/admin/commandes/${number}`, { waitUntil: "networkidle" });
  const advance = async (item: RegExp, stop: string) => { for (let i = 0; i < 8; i++) { const s = p.getByLabel(item); const o = (await s.locator("option").allInnerTexts()).filter((x) => !/Faire avancer|Annuler|Revenir/.test(x)); if (!o.length) return; const pick = o.includes(stop) ? stop : o.find((x) => /Validée|préparation|production/i.test(x)) ?? o[0]!; await s.selectOption({ label: pick }); const save = p.getByRole("button", { name: "Valider", exact: true }); await save.click(); await expect(save).toBeHidden(); await p.waitForTimeout(400); await p.reload({ waitUntil: "networkidle" }); if (pick === stop) return; } };
  await advance(/Nouveau statut de T-shirt/, "Prête à expédier");
  await p.getByRole("button", { name: "Expédier" }).click(); await p.getByLabel("Transporteur").fill("Transporteur de test"); await p.getByRole("button", { name: "Confirmer l'expédition" }).click(); await toast(p, /Expédition enregistrée/);
  await p.reload(); await expect(p.getByText("Partiellement expédiée").or(p.getByText("En préparation")).or(p.getByText("Validée")).first()).toBeVisible();
  await advance(/Nouveau statut de Kakémono/, "Prête à expédier");
  await p.getByRole("button", { name: "Expédier" }).click(); await p.getByLabel("Transporteur").fill("Transporteur de test"); await p.getByRole("button", { name: "Confirmer l'expédition" }).click(); await toast(p, /Expédition enregistrée/);
  for (let i = 0; i < 2; i++) { await p.reload({ waitUntil: "networkidle" }); await p.getByRole("button", { name: "Confirmer la livraison" }).first().click(); await p.getByRole("dialog").getByRole("button", { name: "Confirmer la livraison" }).click(); await toast(p, /Livraison confirmée/); }
  await p.reload(); await expect(p.getByText("Livrée").first()).toBeVisible();
});
test("le collaborateur suit sa livraison et recommande", async ({ browser }) => {
  const p = await as(browser, "collaborateur"); await p.goto(`/commandes/${number}`); await expect(p.getByText("Livrée").first()).toBeVisible();
  await p.goto("/notifications"); await expect(p.getByText(number).first()).toBeVisible();
  await p.goto(`/commandes/${number}`, { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Commander à nouveau" }).click(); await p.waitForURL(/\/panier\?reprise=/); await expect(p.getByRole("listitem").filter({ hasText: "T-shirt unisexe" }).first()).toBeVisible();
  await p.getByRole("link", { name: "Reprendre la demande" }).click(); await p.waitForURL(/kakemono.*reprise=/); await expect(p.getByLabel("Message à faire figurer")).toHaveValue("Rejoignez-nous le 12 mars");
});
test("un refus demande confirmation, se voit côté demandeur et sort du montant", async ({ browser }) => {
  const p = await as(browser, "collaborateur"); await p.goto("/panier", { waitUntil: "networkidle" });
  while (await p.getByRole("button", { name: /^Retirer/ }).count()) { await p.getByRole("button", { name: /^Retirer/ }).first().click(); await p.waitForTimeout(700); }
  await p.goto("/produits/carnet-a5", { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Ajouter au panier" }).click(); await toast(p, /ajouté au panier/);
  await p.goto("/produits/kakemono-roll-up", { waitUntil: "networkidle" }); await p.getByLabel("Titre de la demande").fill("Journée sécurité"); await p.getByLabel("Message à faire figurer").fill("Zéro accident"); await p.getByRole("button", { name: "Ajouter au panier" }).click(); await toast(p, /ajouté au panier/);
  await p.goto("/commande", { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Confirmer la commande" }).click(); await p.waitForURL("**/commandes/CMD-*"); const n = p.url().match(/CMD-[\d-]+/)![0];
  const f = await as(browser, "admin.fanystyle"); await f.goto("/admin/commandes?statut=a-prendre-en-charge"); await expect(f.getByRole("link", { name: n }).first()).toBeAttached();
  const c = await as(browser, "communication"); await c.goto("/admin/validations"); await c.getByRole("row", { name: new RegExp(n) }).getByRole("link").click(); await c.getByRole("button", { name: "Refuser" }).click();
  const d = c.getByRole("dialog"); await expect(d.getByText("Refuser définitivement ce support ?")).toBeVisible(); await d.getByLabel("Motif transmis au demandeur").fill("Message hors charte"); await d.getByRole("button", { name: "Confirmer le refus" }).click(); await toast(c, /Décision enregistrée/);
  await p.goto(`/commandes/${n}`); await expect(p.getByRole("alert").filter({ hasText: "Message hors charte" })).toBeVisible(); await expect(p.getByText("Montant à facturer HT")).toBeVisible(); await expect(p.getByText("Refusé ou annulé")).toBeVisible();
  await p.goto("/commandes"); await expect(p.getByRole("listitem").filter({ hasText: n }).getByText("1 article refusé")).toBeVisible();
  await f.goto(`/admin/commandes/${n}`, { waitUntil: "networkidle" }); await expect(f.getByText("Pas encore facturable")).toBeVisible();
  await p.goto(`/commandes/${n}`, { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Annuler la commande" }).click(); await p.getByLabel("Motif").fill("Essai"); await p.getByRole("dialog").getByRole("button", { name: "Annuler la commande" }).click(); await toast(p, /Commande annulée/);
});
test("la facturation regroupe la commande une seule fois", async ({ browser }) => {
  const p = await as(browser, "facturation.fanystyle"), day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
  await p.goto(`/admin/facturation?du=${day}&au=${day}&groupe=order`, { waitUntil: "networkidle" }); await expect(p.getByText(number).first()).toBeAttached();
  await p.getByRole("button", { name: "Créer les regroupements" }).click(); await p.getByRole("dialog").getByRole("button", { name: "Créer les regroupements" }).click(); await toast(p, /Regroupements créés/);
  await p.reload(); await expect(p.getByText("Aucune commande à facturer sur cette période.")).toBeVisible();
  await p.getByRole("link", { name: /^REG-/ }).first().click(); await p.waitForURL(/facturation\/.+/); await expect(p.getByRole("button", { name: "Valider" })).toBeVisible();
  const r = await p.request.get(`/api/exports/facturation?id=${p.url().split("/").pop()}&format=csv`); expect(r.status()).toBe(200); expect(await r.text()).toContain("CMD-");
});
test("recherche infructueuse suivie en back-office", async ({ browser }) => {
  const c = await as(browser, "collaborateur"); await c.goto("/", { waitUntil: "networkidle" }); await c.locator("input[name=q]:visible").fill("trottinette"); await c.keyboard.press("Enter"); await c.waitForURL(/q=trottinette/); await expect(c.getByText(/Aucun|aucun/).first()).toBeVisible();
  const p = await as(browser, "admin.fanystyle"); await p.goto("/admin/recherches"); await expect(p.getByText("trottinette").first()).toBeVisible();
});
test("demande de produit : envoi, réponse, notification", async ({ browser }) => {
  const c = await as(browser, "collaborateur"); await c.goto("/produit-manquant", { waitUntil: "networkidle" });
  await c.getByLabel("Produit recherché").fill("Gants tactiles"); await c.getByLabel("Description et usage").fill("Pour les équipes en extérieur."); await c.getByRole("button", { name: "Envoyer la demande" }).click(); await toast(c, /Demande envoyée/);
  const p = await as(browser, "admin.fanystyle"); await p.goto("/admin/demandes", { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Traiter Gants tactiles" }).click();
  await p.getByRole("dialog").getByLabel("État").selectOption("accepted"); await p.getByRole("dialog").getByLabel("Réponse au demandeur").fill("Référence en cours d'ajout."); await p.getByRole("button", { name: "Enregistrer" }).click(); await toast(p, /Demande mise à jour/);
  await c.reload(); await expect(c.getByText("Référence en cours d'ajout.").first()).toBeVisible();
});
test("un compte désactivé perd immédiatement l'accès", async ({ browser }) => {
  const r = await as(browser, "regional"); await r.goto("/"); await expect(r).not.toHaveURL(/connexion/);
  const p = await as(browser, "admin.atalian"); await p.goto("/admin/utilisateurs", { waitUntil: "networkidle" });
  const row = p.getByRole("row", { name: /Dominique Exemple/ }); await row.getByRole("button", { name: "Désactiver" }).click(); await p.getByRole("dialog").getByRole("button", { name: "Désactiver" }).click(); await toast(p, /Compte désactivé/);
  await r.goto("/catalogue"); await expect(r).toHaveURL(/connexion/);
});
test("déconnexion : la session est détruite côté serveur", async ({ browser }) => {
  const p = await as(browser, "communication"), cookies = await p.context().cookies();
  await p.goto("/", { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Mon compte" }).first().click(); await p.getByRole("menuitem", { name: /déconne/i }).or(p.getByRole("button", { name: /déconne/i })).first().click(); await expect(p).toHaveURL(/connexion/);
  await p.context().addCookies(cookies); await p.goto("/catalogue"); await expect(p).toHaveURL(/connexion/);
});
