import { z } from "zod";
import "@/server/zod-fr";
import { describe, expect, it } from "vitest";
import { parseCsv, toCsv } from "@/domain/csv";
import { applyBp, parseEuros } from "@/domain/money";
import { blockedByApproval, canTransition, deriveOrderStatus } from "@/domain/order-state";
import { PROVIDER_ONLY, ROLES } from "@/domain/permissions";
import { amountDue, orderTotals, quantityError, shippingFee, unitPrice } from "@/domain/pricing";
import { checkTotp, decrypt, encrypt, hashPassword, totp, verifyPassword } from "@/server/auth/crypto";

const tiers = [{ minQty: 100, unitCents: 80 }, { minQty: 10, unitCents: 100 }];
describe("tarification", () => {
  it("applique le palier atteint, y compris aux bornes", () => {
    expect([1, 10, 99, 100, 500].map((q) => unitPrice(tiers, q))).toEqual([100, 100, 100, 80, 80]);
    expect(unitPrice(tiers, 10, 15)).toBe(115);
  });
  it("contrôle minimum et multiple", () => {
    expect(quantityError(5, 10, 5)).toMatch("minimale");
    expect(quantityError(12, 10, 5)).toMatch("multiple");
    expect(quantityError(1.5, 1, 1)).toMatch("invalide");
    expect(quantityError(15, 10, 5)).toBeNull();
  });
  it("calcule TVA et total en centimes entiers", () => {
    expect(orderTotals([{ unitCents: 333, quantity: 3 }], 101, 2000)).toEqual({ subtotal: 999, discount: 0, shipping: 101, net: 1100, vat: 220, total: 1320 });
    expect(applyBp(5, 1000)).toBe(1); // 0,5 centime arrondi au supérieur
    expect(shippingFee({ feeCents: 1290, freeFromCents: 30000 }, 30000)).toBe(0);
  });
  it("recalcule le montant dû sans les lignes refusées ou annulées", () => {
    expect(amountDue({ active: 10000, discount: 0, shipping: 900, vatBp: 2000 })).toEqual({ net: 10900, vat: 2180, total: 13080, shipping: 900 });
    expect(amountDue({ active: 500, discount: 800, shipping: 0, vatBp: 2000 }).net).toBe(0);
    expect(amountDue({ active: null, discount: 0, shipping: 900, vatBp: 2000 })).toEqual({ net: 0, vat: 0, total: 0, shipping: 0 });
  });
  it("aucun message de validation en anglais", () => {
    const s = z.object({ n: z.coerce.number().int().min(1), t: z.string().min(3), e: z.email(), d: z.iso.date(), u: z.uuid(), o: z.enum(["a"]), l: z.array(z.string()).min(1) });
    for (const v of [{}, { n: NaN, t: "", e: "", d: "", u: "", o: "", l: [] }, { n: 0, t: "ab", e: "x", d: "x", u: "x", o: "z", l: [1] }, { n: 1.5, t: 4, e: 4, d: 4, u: 4, o: 4, l: 4 }]) for (const i of s.safeParse(v).error!.issues) expect(i.message).not.toMatch(/invalid (input|email|string|option)|expected|too |NaN|received/i);
  });
  it("lit les montants saisis à la française", () => {
    expect([parseEuros("1 234,5"), parseEuros("0,07"), parseEuros("12.50 €"), parseEuros("1,234"), parseEuros("-3")]).toEqual([123450, 7, 1250, null, null]);
  });
});
describe("machine à états", () => {
  it("déduit le statut de la commande de ses lignes", () => {
    expect(deriveOrderStatus(["received", "pending_approval"])).toBe("pending_approval");
    expect(deriveOrderStatus(["received", "rejected"])).toBe("received");
    expect(deriveOrderStatus(["rejected", "rejected"])).toBe("rejected");
    expect(deriveOrderStatus(["rejected", "cancelled"])).toBe("cancelled");
    expect(deriveOrderStatus(["shipped", "ready"])).toBe("partially_shipped");
    expect(deriveOrderStatus(["delivered", "cancelled"])).toBe("delivered");
    expect(deriveOrderStatus(["received", "in_production"])).toBe("preparing");
  });
  it("interdit de contourner validation et expédition", () => {
    expect(canTransition("pending_approval", "in_production")).toBe(false);
    expect(canTransition("pending_approval", "validated")).toBe(false);
    expect(canTransition("ready", "shipped")).toBe(false);
    expect(blockedByApproval("block", ["received", "pending_approval"])).toBe(true);
    expect(blockedByApproval("split", ["received", "pending_approval"])).toBe(false);
  });
});
describe("sécurité", () => {
  it("n'accorde aucun droit interne Fanystyle à un rôle client", () => {
    for (const r of ROLES.filter((x) => x.side === "client")) expect(r.permissions.filter((p) => PROVIDER_ONLY.includes(p))).toEqual([]);
  });
  it("respecte les vecteurs de test RFC 6238", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(totp(secret, Math.floor(59 / 30))).toBe("287082");
    expect(totp(secret, Math.floor(1111111109 / 30))).toBe("081804");
    expect(checkTotp(secret, "287082", null, 59_000)).toBe(1);
    expect(checkTotp(secret, "287082", 1, 59_000)).toBeNull(); // rejeu
  });
  it("hache les mots de passe et chiffre les secrets", async () => {
    const h = await hashPassword("Exemple-123456");
    expect(h).not.toContain("Exemple");
    expect(await verifyPassword("Exemple-123456", h)).toBe(true);
    expect(await verifyPassword("exemple-123456", h)).toBe(false);
    const c = encrypt("secret", "clé");
    expect(decrypt(c, "clé")).toBe("secret");
    expect(() => decrypt(c, "autre")).toThrow();
  });
});
describe("csv", () => {
  it("neutralise les formules et relit ses propres exports", () => {
    const out = toCsv(["a", "b"], [["=1+1", 'dit "oui"; ok'], ["x", -5]]);
    expect(out).toContain("'=1+1");
    expect(parseCsv(out)).toEqual([{ a: "'=1+1", b: 'dit "oui"; ok' }, { a: "x", b: "-5" }]);
  });
});
