import "server-only";
import { DomainError } from "@/domain/errors";
import { STOCKED } from "@/domain/labels";
import { orderTotals, quantityError, shippingFee, unitPrice, type Tier } from "@/domain/pricing";
import type { Actor, Tx } from "../db";
import { withUser } from "../db";
import { getSetting } from "./settings";

export type Customization = { title: string; message: string; instructions: string };
export type CartLine = {
  id: string; variantId: string; productId: string; slug: string; ref: string; sku: string; name: string; variantLabel: string; image: string | null; quantity: number; min: number; multiple: number;
  supplyMode: string; isKit: boolean; available: number; leadMin: number; leadMax: number; approval: boolean; customization: Customization | null; artworkFileId: string | null; fileName: string | null;
  unitCents: number; lineCents: number; error: string | null; components: { variantId: string; sku: string; name: string; label: string; quantity: number }[];
};
type Raw = Omit<CartLine, "unitCents" | "lineCents" | "error"> & { tiers: Tier[]; delta: number; published: boolean };

/** Lecture unique du panier, partagée par l'affichage et la validation de commande : prix et stocks viennent toujours de la base. */
export async function readCart(tx: Tx, userId: string, orgId: string): Promise<CartLine[]> {
  const rows = await tx<Raw[]>`
    select ci.id, v.id "variantId", p.id "productId", p.slug, p.ref, v.sku, p.name, v.label "variantLabel", ci.quantity, p.min_quantity "min", p.order_multiple multiple, p.supply_mode "supplyMode", p.is_kit "isKit",
      p.lead_min_days "leadMin", p.lead_max_days "leadMax", coalesce(p.requires_approval, c.requires_approval) approval, ci.customization, ci.artwork_file_id "artworkFileId", f.original_name "fileName",
      v.price_delta_cents delta, (p.status = 'approved' and p.is_visible and v.is_active) published,
      (select i.storage_path from product_images i where i.product_id = p.id order by (i.color_name is distinct from v.color_name), i.position limit 1) image,
      (select coalesce(jsonb_agg(jsonb_build_object('minQty', t.min_qty, 'unitCents', t.unit_price_cents)), '[]') from price_tiers t where t.product_id = p.id) tiers,
      (select coalesce(jsonb_agg(jsonb_build_object('variantId', k.variant_id, 'sku', kv.sku, 'name', kp.name, 'label', kv.label, 'quantity', k.quantity)), '[]') from kit_items k join product_variants kv on kv.id = k.variant_id join products kp on kp.id = kv.product_id where k.kit_product_id = p.id) components,
      case when p.is_kit then (select coalesce(min((select coalesce(sum(i.physical - i.reserved), 0) from inventory i where i.variant_id = k.variant_id) / k.quantity), 0)::int from kit_items k where k.kit_product_id = p.id)
           else (select coalesce(sum(i.physical - i.reserved), 0)::int from inventory i where i.variant_id = v.id) end available
    from carts ca join cart_items ci on ci.cart_id = ca.id join product_variants v on v.id = ci.variant_id join products p on p.id = v.product_id join categories c on c.id = p.category_id left join files f on f.id = ci.artwork_file_id
    where ca.user_id = ${userId} and ca.organization_id = ${orgId} and p.organization_id = ${orgId} order by ci.created_at, ci.id`;
  return rows.map(({ tiers, delta, published, ...r }) => {
    const unitCents = tiers.length ? unitPrice(tiers, r.quantity, delta) : 0;
    const error = !published || !tiers.length ? "Cet article n'est plus disponible."
      : quantityError(r.quantity, r.min, r.multiple)
        ?? (STOCKED.includes(r.supplyMode) && r.available < r.quantity ? (r.available > 0 ? `Stock disponible : ${r.available}.` : "Article en rupture de stock.") : null)
        ?? (r.approval && !r.customization ? "Informations de personnalisation manquantes." : null);
    return { ...r, unitCents, lineCents: unitCents * r.quantity, error };
  });
}

/* La disponibilité ne peut pas être lue sous RLS par un collaborateur (stocks internes) : on passe par les fonctions dédiées. */
async function withAvailability(tx: Tx, lines: CartLine[]) {
  for (const l of lines) {
    if (!STOCKED.includes(l.supplyMode)) continue;
    const [r] = await tx<{ n: number }[]>`select ${l.isKit ? tx`app.kit_available(${l.productId})` : tx`app.variant_available(${l.variantId})`} n`;
    l.available = r!.n;
    if (!l.error || l.error.startsWith("Stock") || l.error.startsWith("Article en rupture")) l.error = l.available < l.quantity ? (l.available > 0 ? `Stock disponible : ${l.available}.` : "Article en rupture de stock.") : null;
    if (!l.error && l.approval && !l.customization) l.error = "Informations de personnalisation manquantes.";
  }
  return lines;
}
export const getCart = (a: Actor) => withUser(a, async (tx) => {
  const lines = await withAvailability(tx, await readCart(tx, a.userId, a.orgId));
  const { vatBp, showTtc, mixedPolicy } = await getSetting(tx, a.orgId, "orders");
  const methods = await tx<{ id: string; name: string; description: string | null; feeCents: number; freeFromCents: number | null; leadMin: number; leadMax: number }[]>`
    select id, name, description, fee_cents "feeCents", free_from_cents "freeFromCents", lead_min_days "leadMin", lead_max_days "leadMax" from shipping_methods where organization_id = ${a.orgId} and is_active order by position`;
  const sub = lines.reduce((s, l) => s + l.lineCents, 0);
  const totals = orderTotals(lines.map((l) => ({ unitCents: l.unitCents, quantity: l.quantity })), lines.length && methods[0] ? shippingFee(methods[0], sub) : 0, vatBp);
  return { lines, methods, totals, vatBp, showTtc, mixedPolicy, ready: lines.length > 0 && lines.every((l) => !l.error) };
});
export const cartCount = (a: Actor) => withUser(a, async (tx) => (await tx<{ n: number }[]>`select count(*)::int n from cart_items`)[0]!.n);

export const addToCart = (a: Actor, i: { variantId: string; quantity: number; customization?: Customization | null; artworkFileId?: string | null }) => withUser(a, async (tx) => {
  const [p] = await tx<{ min: number; multiple: number; approval: boolean; name: string }[]>`select p.min_quantity "min", p.order_multiple multiple, p.name, coalesce(p.requires_approval, c.requires_approval) approval
    from product_variants v join products p on p.id = v.product_id join categories c on c.id = p.category_id where v.id = ${i.variantId} and v.is_active and p.status = 'approved' and p.is_visible`;
  if (!p) throw new DomainError("Cet article n'est plus disponible.", "not_found");
  if (p.approval && !i.customization) throw new DomainError("Renseignez les informations de personnalisation avant d'ajouter cet article.");
  if (i.artworkFileId && !(await tx`select 1 from files where id = ${i.artworkFileId} and uploaded_by = ${a.userId} and kind = 'artwork' and scan_status <> 'quarantined'`).length) throw new DomainError("Fichier introuvable.");
  const [cart] = await tx<{ id: string }[]>`insert into carts (user_id, organization_id) values (${a.userId}, ${a.orgId}) on conflict (user_id, organization_id) do update set updated_at = now() returning id`;
  const [same] = i.customization ? [] : await tx<{ id: string; quantity: number }[]>`select id, quantity from cart_items where cart_id = ${cart!.id} and variant_id = ${i.variantId} and customization is null for update`;
  const quantity = (same?.quantity ?? 0) + i.quantity, err = quantityError(quantity, p.min, p.multiple);
  if (err) throw new DomainError(err);
  if (same) await tx`update cart_items set quantity = ${quantity} where id = ${same.id}`;
  else await tx`insert into cart_items (cart_id, variant_id, quantity, customization, artwork_file_id) values (${cart!.id}, ${i.variantId}, ${quantity}, ${i.customization ? tx.json(i.customization) : null}, ${i.artworkFileId ?? null})`;
  return { name: p.name, quantity };
});
export const setCartQuantity = (a: Actor, id: string, quantity: number) => withUser(a, async (tx) => {
  const [p] = await tx<{ min: number; multiple: number }[]>`select p.min_quantity "min", p.order_multiple multiple from cart_items ci join product_variants v on v.id = ci.variant_id join products p on p.id = v.product_id where ci.id = ${id}`;
  if (!p) throw new DomainError("Ligne introuvable.", "not_found");
  const err = quantityError(quantity, p.min, p.multiple);
  if (err) throw new DomainError(err);
  await tx`update cart_items set quantity = ${quantity} where id = ${id}`;
});
export const removeFromCart = (a: Actor, id: string) => withUser(a, async (tx) => void (await tx`delete from cart_items where id = ${id}`));
/** Recompose un panier à partir d'une commande passée, en ignorant ce qui n'est plus commandable. */
export const reorder = async (a: Actor, number: string) => {
  const items = await withUser(a, (tx) => tx<{ variantId: string; quantity: number }[]>`select i.variant_id "variantId", i.quantity from order_items i join orders o on o.id = i.order_id where o.number = ${number} and not i.requires_approval`);
  let added = 0;
  for (const i of items) { try { await addToCart(a, i); added++; } catch (e) { if (!(e instanceof DomainError)) throw e; } }
  if (!added) throw new DomainError("Aucun article de cette commande ne peut être recommandé tel quel.");
  return { added, skipped: items.length - added };
};
