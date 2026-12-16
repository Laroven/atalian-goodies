import { randomUUID } from "node:crypto";
import { loadSession, login, type Session } from "@/server/auth/accounts";
import { decrypt, sha256 } from "@/server/auth/crypto";
import { withService } from "@/server/db";
import { addToCart } from "@/server/services/cart";
import { saveUpload } from "@/server/services/files";
import { placeOrder } from "@/server/services/orders";
import { DEMO_PASSWORD } from "../../scripts/seed/demo-accounts.ts";

const meta = { ip: "test", userAgent: "vitest" };
export async function as(username: string): Promise<Session> {
  await withService((tx) => tx`delete from rate_events`);
  return (await loadSession(await login(username, DEMO_PASSWORD, meta)))!;
}
export const one = async <T>(q: (tx: Parameters<Parameters<typeof withService>[0]>[0]) => Promise<readonly unknown[]>) => (await withService(q))[0] as T;
export const variant = (slug: string, n = 0) => one<{ id: string }>((tx) => tx`select v.id from product_variants v join products p on p.id = v.product_id where p.slug = ${slug} order by v.position offset ${n} limit 1`).then((r) => r.id);
export const setStock = (variantId: string, free: number) => withService((tx) => tx`update inventory set physical = reserved + ${free} where variant_id = ${variantId} and warehouse_id = (select id from warehouses where code = 'FANY')`);
export const custom = { title: "Salon régional", message: "Rejoignez-nous", instructions: "" };
export const add = (s: Session, variantId: string, quantity: number, approval = false) => addToCart(s, { variantId, quantity, customization: approval ? custom : null });

export async function checkout(s: Session, over: Partial<Parameters<typeof placeOrder>[1]> = {}) {
  const { getCart } = await import("@/server/services/cart");
  const cart = await getCart(s), o = await one<{ a: string; d: string }>((tx) => tx`select a.id a, d.id d from agencies a join addresses d on d.agency_id = a.id where a.id = ${s.agencyId}`);
  return { idempotencyKey: randomUUID(), agencyId: o.a, costCenterId: null, addressId: o.d, shippingMethodId: cart.methods[0]!.id, recipient: "Accueil", internalRef: "", comment: "", expectedTotalCents: cart.totals.total, ...over };
}
export async function order(s: Session, lines: [string, number, boolean?][]) {
  for (const [slug, q, appr] of lines) await add(s, await variant(slug), q, appr);
  const { number } = await placeOrder(s, await checkout(s));
  const items = await withService((tx) => tx<{ id: string; name: string; status: string; requires_approval: boolean; request: string | null; version: string | null }[]>`select i.id, i.name, i.status, i.requires_approval, a.id request, a.current_version_id version from order_items i join orders o on o.id = i.order_id left join approval_requests a on a.order_item_id = i.id where o.number = ${number} order by i.position`);
  return { number, items };
}
export const digest = sha256;
export const artwork = (s: Session) => saveUpload(s, new File([`%PDF-1.4\n${randomUUID()}`], "visuel.pdf"), "artwork");
/** Lien d'accès : chiffré en base, relu ici comme le ferait le service d'envoi. */
export const secretMail = async (recipient: string) => {
  const m = await one<{ html: string; secret: string; status: string }>((tx) => tx`select html, secret_html secret, status from email_outbox where recipient = ${recipient} and secret_html is not null order by created_at desc limit 1`);
  return { ...m, token: /(?:reinitialisation|invitation)\/([\w-]+)/.exec(decrypt(m.secret, process.env.APP_SECRET!))![1]! };
};
