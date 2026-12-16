import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Session } from "@/server/auth/accounts";
import { closePools, withService, withUser } from "@/server/db";
import { decide, prepareArtwork, resubmit } from "@/server/services/approvals";
import { attachInvoice, createBatches, listBatches, previewBatches, setBatchStatus } from "@/server/services/billing";
import { addManyToCart, customRequest, getCart, reorder, reorderLeftovers } from "@/server/services/cart";
import { getProduct, listProducts, toggleFavorite } from "@/server/services/catalog";
import { listGaps } from "@/server/services/needs";
import { advanceOrder, cancelOwnOrder, getOrder, listOrders, placeOrder, setItemStatus } from "@/server/services/orders";
import { importCatalog, saveKit, setProductStatus } from "@/server/services/products";
import { logEmptySearch } from "@/server/services/search-log";
import { createShipment, markDelivered, readyOrders } from "@/server/services/shipments";
import { dashboard } from "@/server/services/stats";
import { createReplenishment, receiveReplenishment, recordMovement } from "@/server/services/stock";
import { add, artwork, as, checkout, custom, one, order, setStock, variant } from "./helpers";

let a: Session, b: Session, com: Session, fany: Session;
beforeAll(async () => { a = await as("collaborateur"); b = await as("collaborateur2"); com = await as("communication"); fany = await as("admin.fanystyle"); });
afterAll(closePools);
const stock = (v: string) => one<{ physical: number; reserved: number }>((tx) => tx`select sum(physical)::int physical, sum(reserved)::int reserved from inventory where variant_id = ${v}`);

describe("catalogue et recherche", () => {
  const names = async (q: string) => (await listProducts(a, { q, limit: 50 })).items.map((i) => i.name);
  it("tolère fautes, accents, pluriels et synonymes", async () => {
    expect(await names("gourdes")).toContain("Gourde isotherme 500 ml");
    expect(await names("kakemno")).toContain("Kakémono roll-up 85 × 200");
    expect(await names("CÉRAMIQUE")).toContain("Mug céramique 320 ml");
    expect(await names("lanyard")).toContain("Tour de cou");
    expect(await names("trottinette")).toEqual([]);
  });
  it("référence ou SKU : résultat exact, jamais d'approximation", async () => {
    const p = (await getProduct(a, "t-shirt"))!, found = async (q: string) => (await listProducts(a, { q, limit: 50 })).items.map((i) => i.ref);
    expect(await found(p.ref)).toEqual([p.ref]);
    expect(await found(p.ref.toLowerCase().replace("-", " "))).toEqual([p.ref]);
    expect(await found(p.variantList[0]!.sku)).toEqual([p.ref]);
    expect((await found(p.ref.slice(0, -1))).every((r) => r.startsWith(p.ref.slice(0, -1)))).toBe(true);
    expect(await found("ATL-987")).toEqual([]);
  });
  it("affiche le prix payé à la quantité minimale", async () => {
    const { items } = await listProducts(a, { limit: 50 });
    for (const i of items) { const p = (await getProduct(a, i.slug))!, tier = [...p.tiers].reverse().find((x) => x.minQty <= p.min) ?? p.tiers[0]!; expect(i.unitCents).toBe(tier.unitCents + p.variantList[0]!.delta); }
  });
  it("combine filtres, tri et pagination", async () => {
    const r = await listProducts(a, { category: "bureau", criteria: ["recycle"], sort: "prix-asc", limit: 2 });
    expect(r.pages).toBeGreaterThan(1);
    expect(r.items[0]!.unitCents).toBeLessThanOrEqual(r.items[1]!.unitCents);
    expect((await listProducts(a, { category: "supports-de-communication" })).total).toBe(4);
  });
  it("n'expose ni brouillon ni produit en vérification", async () => {
    expect(await getProduct(a, "enceinte-bluetooth")).toBeNull();
    expect(await names("polaire")).toEqual([]);
  });
  it("refuse de publier un produit sans justificatif RSE", async () => {
    const p = await one<{ id: string }>((tx) => tx`select id from products where slug = 'enceinte-bluetooth'`);
    await expect(setProductStatus(fany, p.id, "approved", "")).rejects.toThrow("dossier RSE incomplet");
  });
  it("favoris : ajout puis retrait", async () => {
    const p = (await getProduct(a, "polo"))!;
    expect((await toggleFavorite(a, p.id)).favorite).toBe(true);
    expect((await listProducts(a, { favorites: true })).items.map((i) => i.slug)).toContain("polo");
    expect((await toggleFavorite(a, p.id)).favorite).toBe(false);
  });
  it("recherches sans résultat : regroupées, dédupliquées, une seule alerte", async () => {
    await logEmptySearch(a, "Trottinette"); await logEmptySearch(a, "trottinette"); await logEmptySearch(b, "trotinette"); await logEmptySearch(a, "jean.dupont@exemple.fr");
    const g = (await listGaps(fany)).filter((x) => x.label.startsWith("trot"));
    expect(g.map((x) => x.occurrences)).toEqual([2]);
    expect((await listGaps(fany)).some((x) => x.label.includes("@"))).toBe(false);
    expect((await withUser(fany, (tx) => tx`select 1 from notifications where type = 'search.no_result'`)).length).toBe(1);
  });
});

describe("commande", () => {
  it("fige les prix et vide le panier ; un changement de tarif ne touche pas l'historique", async () => {
    const { number } = await order(a, [["carnet-a5", 100]]);
    expect((await getCart(a)).lines).toEqual([]);
    const before = (await getOrder(a, number))!;
    expect(before.items[0]!.unitCents).toBe(378); // palier 100
    await withService((tx) => tx`update price_tiers set unit_price_cents = unit_price_cents + 100 where product_id = ${before.items[0]!.productId}`);
    expect((await getOrder(a, number))!.totalCents).toBe(before.totalCents);
    await withService((tx) => tx`update price_tiers set unit_price_cents = unit_price_cents - 100 where product_id = ${before.items[0]!.productId}`);
    await expect(withService((tx) => tx`update order_items set unit_price_cents = 1, line_cents = quantity where order_id = ${before.id}`)).rejects.toThrow("immuables");
  });
  it("refuse un total périmé", async () => {
    await add(a, await variant("carnet-a5"), 10);
    await expect(placeOrder(a, await checkout(a, { expectedTotalCents: 1 }))).rejects.toThrow("tarifs ont été mis à jour");
    const { number } = await placeOrder(a, await checkout(a));
    await cancelOwnOrder(a, number, "Erreur");
    expect((await getOrder(a, number))!.status).toBe("cancelled");
  });
  it("double clic : cinq envois simultanés créent une seule commande", async () => {
    await add(a, await variant("mug-ceramique"), 12);
    const input = await checkout(a, { idempotencyKey: randomUUID() });
    const r = await Promise.all(Array.from({ length: 5 }, () => placeOrder(a, input)));
    expect(new Set(r.map((x) => x.number)).size).toBe(1);
    expect(r.filter((x) => !x.duplicate).length).toBe(1);
  });
  it("commandes simultanées sur le dernier stock : une seule aboutit, aucune survente", async () => {
    const v = await variant("gourde-inox");
    await setStock(v, 30);
    await add(a, v, 25); await add(b, v, 25);
    const r = await Promise.allSettled([placeOrder(a, await checkout(a)), placeOrder(b, await checkout(b))]);
    expect(r.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    const s = await stock(v);
    expect(s.physical - s.reserved).toBe(5);
    await withService((tx) => tx`delete from cart_items`);
  });
  it("kit : disponibilité et réservation suivent les composants", async () => {
    const mug = await variant("mug-ceramique"), before = await stock(mug);
    await setStock(mug, 7);
    expect((await getProduct(a, "kit-essentiel"))!.available).toBe(7);
    const { number } = await order(a, [["kit-essentiel", 3]]);
    expect((await stock(mug)).reserved).toBe(before.reserved + 3);
    await cancelOwnOrder(a, number, "Test");
    expect((await stock(mug)).reserved).toBe(before.reserved);
    await setStock(mug, 500);
  });
  it("recommande à l'identique", async () => {
    const { number } = await order(a, [["carnet-a5", 10]]);
    expect(await reorder(a, number)).toEqual({ added: 1, skipped: 0, custom: 0 });
    await withService((tx) => tx`delete from cart_items`);
  });
});

describe("commandes mixtes et montants", () => {
  it("plusieurs tailles d'un coup : tout ou rien", async () => {
    const [s1, s2] = [await variant("t-shirt", 0), await variant("t-shirt", 1)];
    await expect(addManyToCart(a, [{ variantId: s1, quantity: 10 }, { variantId: randomUUID(), quantity: 10 }])).rejects.toThrow("n'est plus disponible");
    expect((await getCart(a)).lines).toEqual([]);
    await addManyToCart(a, [{ variantId: s1, quantity: 10 }, { variantId: s2, quantity: 10 }]);
    expect((await getCart(a)).lines.length).toBe(2);
    await withService((tx) => tx`delete from cart_items`);
  });
  it("une commande en attente de validation reste dans les files « à prendre en charge » puis « à expédier »", async () => {
    const { number, items } = await order(a, [["carnet-a5", 10], ["kakemono-roll-up", 1, true]]), inQ = async (status: string) => (await listOrders(fany, { status, limit: 500 })).rows.some((r) => r.number === number);
    expect([(await getOrder(fany, number))!.status, await inQ("a-prendre-en-charge"), await inQ("a-expedier")]).toEqual(["pending_approval", true, false]);
    await setItemStatus(fany, items[0]!.id, "preparing", ""); await setItemStatus(fany, items[0]!.id, "ready", "");
    expect([await inQ("a-prendre-en-charge"), await inQ("a-expedier"), (await readyOrders(fany)).some((r) => r.number === number)]).toEqual([false, true, true]);
    await withService((tx) => tx`update orders set mixed_policy = 'block' where number = ${number}`); // rien n'avance : la commande sort des files
    expect([await inQ("a-expedier"), (await readyOrders(fany)).some((r) => r.number === number)]).toEqual([false, false]);
  });
  it("un refus sort du montant dû, à l'écran, dans les listes et à la facturation", async () => {
    const { number, items } = await order(a, [["carnet-a5", 10], ["kakemono-roll-up", 1, true]]), before = (await getOrder(a, number))!;
    await decide(com, { requestId: items[1]!.request!, versionId: items[1]!.version!, decision: "rejected", comment: "Message hors charte" });
    const o = (await getOrder(a, number))!, refused = o.items[1]!.lineCents;
    expect([o.removed, o.due.net, o.subtotal]).toEqual([refused, before.netCents - refused, before.subtotal]);
    const row = (await listOrders(a, { q: number })).rows[0]!;
    expect([row.netCents, row.totalCents, row.refused, row.billingStatus]).toEqual([o.due.net, o.due.total, 1, "not_yet"]);
    expect((await withUser(a, (tx) => tx`select 1 from notifications where link = ${"/commandes/" + number} and title like '%Commande reçue%'`)).length).toBe(0);
    await setItemStatus(fany, items[0]!.id, "ready", "").catch(() => setItemStatus(fany, items[0]!.id, "preparing", "").then(() => setItemStatus(fany, items[0]!.id, "ready", "")));
    const sh = await createShipment(fany, { orderNumber: number, carrier: "Test", trackingNumber: "", trackingUrl: "", items: [{ id: items[0]!.id, quantity: 10 }] });
    expect(sh).toBeTruthy();
    const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
    const g = (await previewBatches(fany, { scope: "order", from: day, to: day })).find((x) => x.label === number);
    expect([g?.net, g?.total]).toEqual([o.due.net, o.due.total]);
    expect((await customRequest(a, items[1]!.id))!.customization.title).toBe(custom.title);
    expect(await customRequest(b, items[1]!.id)).toBeNull();
    expect(await reorder(a, number)).toEqual({ added: 1, skipped: 0, custom: 1 });
    expect((await reorderLeftovers(a, number)).map((x) => [x.custom, !!x.slug])).toEqual([[true, true]]);
    await withService((tx) => tx`delete from cart_items`);
  });
  it("traitement groupé, puis retour d'une étape avec motif", async () => {
    const { number, items } = await order(a, [["carnet-a5", 10], ["mug-ceramique", 12]]), st = async () => (await getOrder(fany, number))!.items.map((i) => i.status);
    expect(await advanceOrder(fany, number, "preparing")).toEqual({ moved: 2 }); expect(await advanceOrder(fany, number, "ready")).toEqual({ moved: 2 });
    expect(await st()).toEqual(["ready", "ready"]);
    await expect(advanceOrder(fany, number, "ready")).rejects.toThrow("Aucun article");
    await expect(setItemStatus(fany, items[0]!.id, "preparing", "")).rejects.toThrow("pourquoi");
    await setItemStatus(fany, items[0]!.id, "preparing", "Erreur de pointage"); await setItemStatus(fany, items[0]!.id, "received", "Pas encore commencé");
    expect(await st()).toEqual(["received", "ready"]);
  });
});

describe("validation des kakémonos", () => {
  it("bloque la production tant que la communication n'a pas approuvé", async () => {
    const { items } = await order(a, [["kakemono-roll-up", 1, true]]);
    expect(items[0]!.status).toBe("pending_approval");
    await expect(setItemStatus(fany, items[0]!.id, "in_production", "")).rejects.toThrow("impossible");
    await expect(withService((tx) => tx`update order_items set status = 'in_production' where id = ${items[0]!.id}`)).rejects.toThrow("Validation communication requise");
  });
  it("modification demandée → nouvelle version → approbation → modification = approbation annulée", async () => {
    const { number, items } = await order(a, [["kakemono-roll-up", 1, true]]), it0 = items[0]!;
    await decide(com, { requestId: it0.request!, versionId: it0.version!, decision: "changes_requested", comment: "Logo trop petit" });
    await resubmit(a, it0.id, { ...custom, title: "Version 2" }, await artwork(a));
    await expect(decide(com, { requestId: it0.request!, versionId: it0.version!, decision: "approved", comment: "" })).rejects.toThrow("nouvelle version");
    const v2 = (await getOrder(a, number))!.items[0]!.approval!;
    await decide(com, { requestId: it0.request!, versionId: v2.currentVersionId, decision: "approved", comment: "" });
    expect((await getOrder(a, number))!.status).toBe("validated");
    await expect(resubmit(b, it0.id, custom, null)).rejects.toThrow("Seul le demandeur");
    await resubmit(a, it0.id, { ...custom, title: "Version 3" }, await artwork(a));
    const o = (await getOrder(a, number))!;
    expect([o.status, o.items[0]!.approval!.approvedVersionId]).toEqual(["pending_approval", null]);
    expect(o.items[0]!.approval!.history.map((h) => h.action)).toEqual(["submitted", "changes_requested", "resubmitted", "approved", "invalidated", "resubmitted"]);
    await expect(setItemStatus(fany, it0.id, "in_production", "")).rejects.toThrow();
    await decide(com, { requestId: it0.request!, versionId: o.items[0]!.approval!.currentVersionId, decision: "approved", comment: "" });
    await setItemStatus(fany, it0.id, "in_production", "");
    await expect(resubmit(a, it0.id, custom, null)).rejects.toThrow("ne peut plus être modifié");
  });
  it("refus : la ligne est clôturée et le demandeur prévenu", async () => {
    const { number, items } = await order(a, [["kakemono-roll-up", 1, true]]);
    await decide(com, { requestId: items[0]!.request!, versionId: items[0]!.version!, decision: "rejected", comment: "Hors campagne" });
    expect((await getOrder(a, number))!.status).toBe("rejected");
    expect((await withUser(a, (tx) => tx`select 1 from notifications where type = 'approval.rejected' and link = ${"/commandes/" + number}`)).length).toBe(1);
    await expect(decide(com, { requestId: items[0]!.request!, versionId: items[0]!.version!, decision: "approved", comment: "" })).rejects.toThrow("déjà été traitée");
  });
  it("sans visuel, aucun accord possible ; le graphisme dépose, la communication décide", async () => {
    const { number, items } = await order(a, [["kakemono-roll-up", 1, true]]), i = items[0]!, graph = await as("graphisme.fanystyle");
    await expect(decide(com, { requestId: i.request!, versionId: i.version!, decision: "approved", comment: "" })).rejects.toThrow("visuel réel");
    expect((await withUser(graph, (tx) => tx`select 1 from notifications where type = 'artwork.needed' and link = ${"/admin/validations/" + i.request}`)).length).toBe(1);
    await expect(prepareArtwork(com, i.id, await artwork(com), "")).rejects.toThrow("autorisation");
    await prepareArtwork(graph, i.id, await artwork(graph), "BAT composé");
    const v = (await getOrder(com, number))!.items[0]!.approval!;
    expect([v.status, v.versions[0]!.no, v.versions[0]!.customization.title]).toEqual(["pending", 2, custom.title]);
    await decide(com, { requestId: i.request!, versionId: v.currentVersionId, decision: "approved", comment: "" });
    await setItemStatus(fany, i.id, "in_production", "");
  });
  it("une commande annulée ne peut plus être approuvée ni relancée, même directement en base", async () => {
    const { number, items } = await order(a, [["kakemono-roll-up", 1, true]]), i = items[0]!;
    await resubmit(a, i.id, custom, await artwork(a));
    const v = (await getOrder(a, number))!.items[0]!.approval!.currentVersionId;
    await cancelOwnOrder(a, number, "Événement reporté");
    await expect(decide(com, { requestId: i.request!, versionId: v, decision: "approved", comment: "" })).rejects.toThrow("annulée");
    expect((await getOrder(a, number))!.items[0]!.approval!.status).toBe("cancelled");
    await expect(withService((tx) => tx`update order_items set status = 'received' where id = ${i.id}`)).rejects.toThrow("clôturée");
  });
  it("un kit contenant un support soumis à validation l'est aussi", async () => {
    const kit = await one<{ id: string; items: { variantId: string; quantity: number }[] }>((tx) => tx`select p.id, (select jsonb_agg(jsonb_build_object('variantId', variant_id, 'quantity', quantity)) from kit_items k where k.kit_product_id = p.id) items from products p where p.is_kit order by p.ref limit 1`);
    const needs = () => one<{ n: boolean }>((tx) => tx`select app.needs_approval(${kit.id}) n`).then((r) => r.n);
    expect(await needs()).toBe(false);
    await saveKit(fany, kit.id, [...kit.items, { variantId: await variant("kakemono-roll-up"), quantity: 1 }]);
    expect(await needs()).toBe(true);
    await saveKit(fany, kit.id, kit.items);
  });
  it("une commande s'impute à une agence de sa région et à un centre de coût cohérent", async () => {
    const far = await one<{ a: string; cc: string }>((tx) => tx`select a.id a, c.id cc from agencies a join cost_centers c on c.agency_id = a.id where a.region_id <> ${a.regionId} and a.organization_id = ${a.orgId} limit 1`);
    await add(a, await variant("carnet-a5"), 10);
    await expect(placeOrder(a, await checkout(a, { agencyId: far.a }))).rejects.toThrow("votre région");
    await expect(placeOrder(a, await checkout(a, { costCenterId: far.cc }))).rejects.toThrow("pas rattaché");
    await withService((tx) => tx`delete from cart_items`);
  });
  it("panier mixte : règle « séparer » puis règle « bloquer »", async () => {
    const free = await order(a, [["carnet-a5", 10], ["kakemono-roll-up", 1, true]]);
    expect(await setItemStatus(fany, free.items[0]!.id, "preparing", "")).toBe("pending_approval");
    await withService((tx) => tx`update site_settings set value = '{"mixedPolicy":"block"}' where key = 'orders' and organization_id = ${a.orgId}`);
    const blocked = await order(a, [["carnet-a5", 10], ["kakemono-roll-up", 1, true]]);
    await expect(setItemStatus(fany, blocked.items[0]!.id, "preparing", "")).rejects.toThrow("bloquée");
    await withService((tx) => tx`update site_settings set value = '{}' where key = 'orders' and organization_id = ${a.orgId}`);
  });
});

describe("logistique et facturation", () => {
  it("expédition partielle, solde, livraison et sortie de stock", async () => {
    const v = await variant("carnet-a5"), s0 = await stock(v), { number, items } = await order(a, [["carnet-a5", 30]]), id = items[0]!.id;
    const ship = (q: number) => createShipment(fany, { orderNumber: number, carrier: "Test", trackingNumber: "", trackingUrl: "", items: [{ id, quantity: q }] });
    await expect(ship(10)).rejects.toThrow("pas prête");
    await setItemStatus(fany, id, "preparing", ""); await setItemStatus(fany, id, "ready", "");
    await ship(10);
    expect((await getOrder(a, number))!.status).toBe("partially_shipped");
    await expect(ship(25)).rejects.toThrow("reste 20");
    await ship(20);
    expect(await stock(v)).toEqual({ physical: s0.physical - 30, reserved: s0.reserved });
    const sh = (await getOrder(a, number))!.shipments;
    await markDelivered(fany, sh[0]!.id);
    expect((await getOrder(a, number))!.status).toBe("shipped");
    await markDelivered(fany, sh[1]!.id);
    expect((await getOrder(a, number))!.status).toBe("delivered");
  });
  it("inventaire et réception historisés, jamais sous le réservé", async () => {
    const v = await variant("carnet-a5"), w = await one<{ id: string }>((tx) => tx`select id from warehouses where code = 'FANY'`), f = await one<{ id: string }>((tx) => tx`select id from suppliers limit 1`);
    await order(a, [["carnet-a5", 10]]);
    await expect(recordMovement(fany, { variantId: v, warehouseId: w.id, type: "count", quantity: 0, reason: "Inventaire" })).rejects.toThrow("réservées");
    const before = await stock(v), r = await createReplenishment(fany, { supplierId: f.id, warehouseId: w.id, expectedAt: null, notes: "", items: [{ variantId: v, quantity: 50 }] }), li = await one<{ id: string }>((tx) => tx`select id from replenishment_items where replenishment_id = ${r.id}`);
    await receiveReplenishment(fany, r.id, [{ itemId: li.id, quantity: 20 }]);
    await expect(receiveReplenishment(fany, r.id, [{ itemId: li.id, quantity: 31 }])).rejects.toThrow("dépasse");
    expect((await stock(v)).physical).toBe(before.physical + 20);
  });
  it("regroupement sans double facturation, même en parallèle ; annulation réversible", async () => {
    const p = { scope: "region" as const, from: "2026-01-01", to: "2027-12-31" };
    const expected = (await previewBatches(fany, p)).reduce((s, g) => s + g.total, 0);
    const r = await Promise.allSettled([createBatches(fany, p), createBatches(fany, p)]);
    expect(r.filter((x) => x.status === "fulfilled").length).toBe(1);
    const all = await listBatches(fany);
    expect(all.reduce((s, x) => s + x.total, 0)).toBe(expected);
    expect((await one<{ n: number }>((tx) => tx`select count(*)::int - count(distinct order_id)::int n from billing_batch_orders`)).n).toBe(0);
    await setBatchStatus(fany, all[0]!.id, "cancelled");
    expect((await previewBatches(fany, p)).map((g) => g.label)).toEqual([all[0]!.label]);
    await expect(attachInvoice(fany, { batchId: all[1]!.id, externalNumber: "F-1", issuedAt: "2026-12-16" }, null)).rejects.toThrow("Validez");
    await setBatchStatus(fany, all[1]!.id, "validated");
    await attachInvoice(fany, { batchId: all[1]!.id, externalNumber: "F-1", issuedAt: "2026-12-16" }, null);
    await expect(setBatchStatus(fany, all[1]!.id, "cancelled")).rejects.toThrow();
  });
  it("indicateurs bornés au périmètre de l'utilisateur", async () => {
    const f = { from: "2026-01-01", to: "2027-12-31" }, g = await dashboard(fany, f), r = await dashboard(await as("regional"), f);
    expect(g.kpi.orders).toBeGreaterThan(r.kpi.orders);
    expect(r.regions.map((x) => x.label)).toEqual(["Île-de-France"]);
    expect(g.series.reduce((s, x) => s + x.spend, 0)).toBe(g.kpi.spend);
  });
});
describe("import du catalogue", () => {
  const head = "reference;nom;categorie;description_courte;prix_ht;quantite_min;multiple;variante;sku\n";
  it("rejette tout le fichier à la première erreur, crée sinon des brouillons", async () => {
    const bad = await importCatalog(fany, head + "IMP-1;Gomme;bureau;;0,40;100;50;;IMP-1\nIMP-2;X;inconnue;;abc;1;1;;", true);
    expect([bad.committed, bad.errors.length]).toEqual([false, 1]);
    const ok = await importCatalog(fany, head + "IMP-1;Gomme;bureau;Naturelle;0,40;100;50;Blanche;IMP-1B\nIMP-1;Gomme;bureau;;0,40;100;50;Grise;IMP-1G", true);
    expect(ok).toMatchObject({ committed: true, products: 1 });
    expect((await one<{ status: string; n: number }>((tx) => tx`select status, (select count(*)::int from product_variants v where v.product_id = p.id) n from products p where ref = 'IMP-1'`))).toEqual({ status: "draft", n: 2 });
  });
});
