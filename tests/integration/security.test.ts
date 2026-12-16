import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadSession, login, logout, mfaStep, requestReset, setPasswordWithToken, startMfaEnrollment, verifyMfa, type Session } from "@/server/auth/accounts";
import { totp } from "@/server/auth/crypto";
import { PROVIDER_ONLY } from "@/domain/permissions";
import { closePools, withService, withUser } from "@/server/db";
import { getProduct } from "@/server/services/catalog";
import { fileUrl, openFile, saveUpload } from "@/server/services/files";
import { getOrder, listOrders } from "@/server/services/orders";
import { recordMovement } from "@/server/services/stock";
import { listUsers, saveUser, setRolePermissions, setUserState } from "@/server/services/users";
import { as, one, order, secretMail, variant } from "./helpers";
import { createFirstAdmin } from "../../scripts/install.ts";
import { DEMO_PASSWORD } from "../../scripts/seed/demo-accounts.ts";

const meta = { ip: "sec", userAgent: "t" };
let collab: Session, other: Session, regional: Session, com: Session, admin: Session, fany: Session, temoin: Session;
beforeAll(async () => { collab = await as("collaborateur"); other = await as("collaborateur2"); regional = await as("regional"); com = await as("communication"); admin = await as("admin.atalian"); fany = await as("admin.fanystyle"); temoin = await as("temoin"); });
afterAll(closePools);

describe("authentification", () => {
  it("refuse de la même façon un compte inconnu et un mauvais mot de passe", async () => {
    await expect(login("inconnu", "x", meta)).rejects.toThrow("Identifiant ou mot de passe incorrect.");
    await expect(login("collaborateur", "mauvais", meta)).rejects.toThrow("Identifiant ou mot de passe incorrect.");
  });
  it("bloque après six échecs, même avec le bon mot de passe ensuite", async () => {
    for (let i = 0; i < 6; i++) await expect(login("profil1", "mauvais", meta)).rejects.toThrow();
    await expect(login("profil1", DEMO_PASSWORD, meta)).rejects.toThrow("Trop de tentatives");
  });
  it("déconnexion, expiration et désactivation invalident la session", async () => {
    const t = await login("production.fanystyle", DEMO_PASSWORD, meta);
    expect(await loadSession(t)).toBeTruthy();
    await withService((tx) => tx`update sessions set last_seen_at = now() - interval '3 hours' where user_id = (select id from profiles where username = 'production.fanystyle')`);
    expect(await loadSession(t)).toBeNull();
    const t2 = await login("production.fanystyle", DEMO_PASSWORD, meta);
    await logout(t2);
    expect(await loadSession(t2)).toBeNull();
    const t3 = await login("production.fanystyle", DEMO_PASSWORD, meta), id = (await loadSession(t3))!.userId;
    await setUserState(fany, id, "disable");
    expect(await loadSession(t3)).toBeNull();
    await expect(login("production.fanystyle", DEMO_PASSWORD, meta)).rejects.toThrow();
    await setUserState(fany, id, "enable");
  });
  it("réinitialise le mot de passe avec un lien à usage unique", async () => {
    await requestReset("inexistant@demo.invalid", "r"); // silencieux
    await requestReset("production.fanystyle", "r");
    const { token } = await secretMail("production.fanystyle@demo.invalid");
    await setPasswordWithToken("reset", token, "Nouveau-Secret-2026");
    await expect(setPasswordWithToken("reset", token, "Encore-Un-2026")).rejects.toThrow("plus valable");
    expect(await login("production.fanystyle", "Nouveau-Secret-2026", meta)).toBeTruthy();
    await expect(login("production.fanystyle", DEMO_PASSWORD, meta)).rejects.toThrow();
  });
  it("MFA : inscription, puis code exigé à chaque session", async () => {
    let s = await as("facturation.fanystyle");
    const { secret } = await startMfaEnrollment(s);
    await expect(verifyMfa(s, "000000")).rejects.toThrow();
    await verifyMfa(s, totp(secret, Math.floor(Date.now() / 30000)));
    s = await as("facturation.fanystyle");
    expect(mfaStep(s)).toBe("verify");
    process.env.MFA_REQUIRED = "false";
  });
});

describe("isolation des données", () => {
  it("un collaborateur ne voit que ses commandes", async () => {
    const mine = await listOrders(collab, { limit: 100 });
    expect(mine.total).toBeGreaterThan(0);
    const foreign = await one<{ number: string }>((tx) => tx`select number from orders where user_id = ${other.userId} limit 1`);
    expect(await getOrder(collab, foreign.number)).toBeNull();
    expect(await getOrder(admin, foreign.number)).not.toBeNull();
  });
  it("un responsable est borné à sa région, la communication aux commandes à valider", async () => {
    const rows = (await listOrders(regional, { limit: 200 })).rows;
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r) => r.region))).toEqual(new Set(["Île-de-France"]));
    const n = await withUser(com, (tx) => tx`select 1 from orders where not has_approval and user_id <> ${com.userId}`);
    expect(n.length).toBe(0);
  });
  it("aucune donnée ne traverse les organisations", async () => {
    expect((await listOrders(temoin, {})).total).toBe(0);
    expect(await getProduct(temoin, "carnet-a5")).toBeNull();
    for (const t of ["products", "orders", "regions", "product_variants", "price_tiers"]) {
      const rows = await withUser(temoin, (tx) => tx`select count(*)::int n from ${tx(t)} where ${t === "product_variants" || t === "price_tiers" ? tx`true` : tx`organization_id <> ${temoin.orgId}`}`);
      expect([t, rows[0]!.n]).toEqual([t, 0]);
    }
  });
  it("sans contexte utilisateur, la base ne renvoie rien", async () => {
    const nobody = { userId: "00000000-0000-0000-0000-000000000000", orgId: collab.orgId };
    for (const t of ["products", "price_tiers", "orders", "files", "profiles"]) expect((await withUser(nobody, (tx) => tx`select 1 from ${tx(t)}`)).length).toBe(0);
  });
  it("coûts et fournisseurs sont invisibles côté ATALIAN, y compris pour l'administrateur", async () => {
    for (const s of [collab, admin, com]) for (const t of ["product_costs", "suppliers", "inventory", "replenishments"]) expect((await withUser(s, (tx) => tx`select 1 from ${tx(t)}`)).length).toBe(0);
    expect((await withUser(fany, (tx) => tx`select 1 from product_costs`)).length).toBeGreaterThan(0);
  });
  it("un collaborateur ne peut modifier ni prix, ni stock, ni rôle, ni validation directement en base", async () => {
    const changed = async (f: Parameters<typeof withUser>[1]) => { try { return ((await withUser(collab, f)) as unknown[]).length; } catch (e) { return (e as { code: string }).code; } };
    expect(await changed((tx) => tx`update price_tiers set unit_price_cents = 1 returning 1`)).toBe(0);
    expect(await changed((tx) => tx`update inventory set physical = 9999 returning 1`)).toBe(0);
    expect(await changed((tx) => tx`update memberships set role_id = (select id from roles where key = 'admin_atalian') returning 1`)).toBe(0);
    expect(await changed((tx) => tx`update approval_requests set status = 'approved' returning 1`)).toBe(0);
    expect(["42501", "P0001"]).toContain(await changed((tx) => tx`insert into role_permissions select role_id, 'settings.manage' from memberships`));
    expect(await changed((tx) => tx`insert into role_permissions select role_id, 'stats.view' from memberships`)).toBe("42501");
    expect(await changed((tx) => tx`select * from local_credentials`)).toBe("42501");
    expect(await changed((tx) => tx`select * from sessions`)).toBe("42501");
  });
});

describe("utilisateurs et rôles", () => {
  const role = (k: string) => one<{ id: string }>((tx) => tx`select id from roles where key = ${k}`).then((r) => r.id);
  const draft = async (k: string, regionId: string | null = null) => ({ id: null, fullName: "Nouvelle Personne", email: `n${Math.random()}@demo.invalid`, username: `n${Math.random().toString(36).slice(2, 10)}`, jobTitle: "", roleId: await role(k), regionId, agencyId: null, costCenterId: null });
  it("interdit l'escalade de privilèges", async () => {
    await expect(saveUser(admin, await draft("fanystyle_admin"))).rejects.toThrow("réservé à Fanystyle");
    await expect(saveUser(regional, await draft("admin_atalian", regional.regionId))).rejects.toThrow("collaborateurs de votre région");
    await expect(saveUser(admin, { ...(await draft("collaborateur")), id: admin.userId })).rejects.toThrow("propre rôle");
    await expect(setRolePermissions(fany, await role("collaborateur"), ["catalog.view", "catalog.costs"])).rejects.toThrow("droits internes");
    await expect(setRolePermissions(admin, await role("collaborateur"), ["catalog.view"])).rejects.toThrow("Réservé");
  });
  it("invite, active, et n'expose pas les comptes Fanystyle au client", async () => {
    const d = await draft("collaborateur");
    await saveUser(admin, d);
    const m = await secretMail(d.email);
    expect(m.status).toBe("captured");
    await setPasswordWithToken("invite", m.token, "Bienvenue-2026-x");
    expect(await login(d.username, "Bienvenue-2026-x", meta)).toBeTruthy();
    expect((await listUsers(admin)).every((u) => u.side === "client")).toBe(true);
  });
  it("les liens d'accès sont masqués dans la boîte d'envoi", async () => {
    const d = await draft("collaborateur"); await saveUser(admin, d);
    const m = await secretMail(d.email);
    expect(m.html).not.toContain(m.token); expect(m.html).not.toContain("/invitation/"); expect(m.secret).not.toContain(m.token);
  });
  it("Fanystyle ne peut ni s'attribuer la validation, ni créer ou détourner un compte valideur", async () => {
    const own = [...fany.permissions] as Parameters<typeof setRolePermissions>[2];
    await expect(setRolePermissions(fany, await role("fanystyle_admin"), [...own, "approvals.review"])).rejects.toThrow("ATALIAN");
    await expect(setRolePermissions(fany, await role("fanystyle_graphisme"), ["catalog.view", "approvals.review"])).rejects.toThrow("ATALIAN");
    await expect(setRolePermissions(fany, await role("fanystyle_admin"), own)).rejects.toThrow("propre rôle");
    await expect(saveUser(fany, await draft("communication"))).rejects.toThrow("administrateur ATALIAN");
    await expect(saveUser(fany, { ...(await draft("collaborateur")), id: com.userId })).rejects.toThrow("administrateur ATALIAN");
    await expect(withService(async (tx) => tx`insert into role_permissions values (${await role("fanystyle_production")}, 'approvals.review')`)).rejects.toThrow("revient au client");
    await expect(withService(async (tx) => tx`insert into role_permissions values (${await role("admin_atalian")}, 'stock.view')`)).rejects.toThrow("interne");
    for (const p of PROVIDER_ONLY) await expect(setRolePermissions(fany, await role("admin_atalian"), ["catalog.view", p])).rejects.toThrow("droits internes");
  });
  it("changer une adresse annule les anciens liens, est tracé et réémet l'invitation", async () => {
    const d = await draft("collaborateur"), { id } = await saveUser(admin, d), old = await secretMail(d.email), email = `corrige${Math.random()}@demo.invalid`;
    await saveUser(admin, { ...d, id, email });
    await expect(setPasswordWithToken("invite", old.token, "Bienvenue-2026-x")).rejects.toThrow("plus valable");
    expect((await secretMail(email)).token).not.toBe(old.token);
    expect((await one<{ data: { avant: { email: string } } }>((tx) => tx`select data from audit_logs where action = 'user.updated' and entity_id = ${id} order by id desc limit 1`)).data.avant.email).toBe(d.email);
  });
  it("un second premier administrateur est refusé", async () => {
    await expect(createFirstAdmin(process.env.DATABASE_URL_ADMIN!, "autre@exemple.invalid", "Autre Admin")).rejects.toThrow("existe déjà");
  });
});

describe("fichiers privés", () => {
  const pdf = (body = "") => new File([`%PDF-1.4\n${body}`], "visuel.pdf", { type: "application/pdf" });
  it("refuse les types déguisés et met en quarantaine les PDF actifs", async () => {
    await expect(saveUpload(collab, new File(["<svg onload=alert(1)>"], "logo.png", { type: "image/png" }), "artwork")).rejects.toThrow("Format non accepté");
    for (const active of ["/OpenAction /JavaScript", "/J#61vaScript", "/Open#41ction"]) await expect(saveUpload(collab, pdf(active), "artwork")).rejects.toThrow("quarantaine");
  });
  it("lien signé, personnel et limité dans le temps", async () => {
    const id = await saveUpload(collab, pdf(), "artwork"), parse = (u: string) => { const q = new URL(u, "http://x").searchParams; return [Number(q.get("exp")), q.get("sig")!] as const; };
    expect(await openFile(collab, id, ...parse(fileUrl(id, collab.userId)))).toBeTruthy();
    expect(await openFile(other, id, ...parse(fileUrl(id, collab.userId)))).toBeNull(); // lien transféré
    expect(await openFile(other, id, ...parse(fileUrl(id, other.userId)))).toBeNull(); // signature valide mais RLS
    expect(await openFile(collab, id, ...parse(fileUrl(id, collab.userId, -1)))).toBeNull();
  });
});
describe("données internes Fanystyle", () => {
  it("toute table de l'application est protégée par la RLS", async () => {
    expect(await withService((tx) => tx`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity and relname <> 'schema_migrations'`)).toHaveLength(0);
  });
  it("mouvements de stock et documents internes restent invisibles pour l'administrateur ATALIAN", async () => {
    const v = await variant("carnet-a5"), wh = await one<{ id: string }>((tx) => tx`select id from warehouses where code = 'FANY'`);
    await recordMovement(fany, { variantId: v, warehouseId: wh.id, type: "receipt", quantity: 5, reason: "Livraison fournisseur confidentielle" });
    const read = (s: Session) => withUser(s, (tx) => tx`select 1 from audit_logs where data::text like '%confidentielle%'`);
    expect([(await read(admin)).length, (await read(fany)).length]).toEqual([0, 1]);
    const p = await one<{ id: string }>((tx) => tx`select product_id id from product_variants where id = ${v}`);
    await withService((tx) => tx`insert into product_documents (product_id, kind, title, is_client_visible) values (${p.id}, 'technical', 'Devis interne', false), (${p.id}, 'rse_evidence', 'Preuve interne', false)`);
    const docs = (s: Session) => withUser(s, (tx) => tx<{ title: string }[]>`select title from product_documents where title like '%interne' order by title`).then((r) => r.map((d) => d.title));
    expect([await docs(collab), await docs(admin), await docs(fany)]).toEqual([[], ["Preuve interne"], ["Devis interne", "Preuve interne"]]);
  });
});
describe("journal", () => {
  it("n'est ni modifiable ni effaçable, même par le service", async () => {
    await order(collab, [["carnet-a5", 10]]);
    await expect(withService((tx) => tx`delete from audit_logs`)).rejects.toThrow();
    await expect(withService((tx) => tx`update approval_history set comment = 'x'`)).rejects.toThrow();
  });
});
