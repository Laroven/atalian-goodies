import "server-only";
import type { Actor, Tx } from "../db";
import { withUser } from "../db";

export type Card = {
  id: string; slug: string; ref: string; name: string; short: string; category: string; image: string | null; fromCents: number; fromQty: number; unitCents: number; min: number; multiple: number;
  supplyMode: string; isKit: boolean; isNew: boolean; approval: boolean; available: number; favorite: boolean; criteria: string[]; variants: number; firstVariant: string | null;
};
export type Filters = { q?: string; category?: string; criteria?: string[]; min?: number; max?: number; stock?: boolean; sort?: string; page?: number; ids?: string[]; featured?: boolean; fresh?: boolean; favorites?: boolean; limit?: number };

const cardColumns = (tx: Tx) => tx`
  p.id, p.slug, p.ref, p.name, p.short_description short, c.name category, p.min_quantity "min", p.order_multiple multiple, p.supply_mode "supplyMode", p.is_kit "isKit", p.is_new "isNew",
  app.needs_approval(p.id) approval,
  (select i.storage_path from product_images i where i.product_id = p.id order by i.position limit 1) image,
  (select min(t.unit_price_cents) from price_tiers t where t.product_id = p.id) "fromCents",
  (select t.min_qty from price_tiers t where t.product_id = p.id order by t.unit_price_cents, t.min_qty limit 1) "fromQty",
  greatest(0, coalesce((select t.unit_price_cents from price_tiers t where t.product_id = p.id and t.min_qty <= p.min_quantity order by t.min_qty desc limit 1), (select t.unit_price_cents from price_tiers t where t.product_id = p.id order by t.min_qty limit 1))
    + coalesce((select v.price_delta_cents from product_variants v where v.product_id = p.id and v.is_active order by v.position limit 1), 0)) "unitCents",
  (select count(*)::int from product_variants v where v.product_id = p.id and v.is_active) variants,
  (select v.id from product_variants v where v.product_id = p.id and v.is_active order by v.position limit 1) "firstVariant",
  case when p.is_kit then app.kit_available(p.id) else (select coalesce(sum(app.variant_available(v.id)),0)::int from product_variants v where v.product_id = p.id and v.is_active) end available,
  exists(select 1 from favorites f where f.product_id = p.id and f.user_id = app.uid()) favorite,
  array(select sc.label from product_criteria pc join sustainability_criteria sc on sc.id = pc.criterion_id where pc.product_id = p.id order by sc.label) criteria`;

/** Termes équivalents issus des synonymes gérés en back-office. */
async function expand(tx: Tx, orgId: string, q: string): Promise<string[]> {
  const rows = await tx<{ n: string; alt: string }[]>`
    select app.norm(${q}) n, unnest(array[case when app.norm(${q}) like '%' || app.norm(term) || '%' then null else app.norm(term) end]) alt from search_synonyms
    where organization_id = ${orgId} and (' ' || app.norm(synonyms) || ' ') like '% ' || app.norm(${q}) || ' %'`;
  const [self] = await tx<{ n: string }[]>`select app.norm(${q}) n`;
  return [...new Set([self!.n, ...rows.map((r) => r.alt)].filter(Boolean))];
}
/** « ATL-121 », « atl 121 » ou un SKU : la référence exacte d'abord, sinon celles qui commencent ainsi. Aucun résultat approché. */
async function byReference(tx: Tx, orgId: string, q: string): Promise<string[]> {
  const code = q.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (code.length < 4 || !/\d/.test(code)) return [];
  const flat = (c: ReturnType<Tx>) => tx`regexp_replace(lower(${c}), '[^a-z0-9]', '', 'g')`;
  const rows = await tx<{ id: string; exact: boolean }[]>`select p.id, bool_or(${flat(tx`p.ref`)} = ${code} or ${flat(tx`v.sku`)} = ${code}) exact from products p left join product_variants v on v.product_id = p.id and v.is_active
    where p.organization_id = ${orgId} and (${flat(tx`p.ref`)} like ${code + "%"} or ${flat(tx`v.sku`)} like ${code + "%"}) group by p.id`;
  const exact = rows.filter((r) => r.exact);
  return (exact.length ? exact : rows).map((r) => r.id);
}
function matches(tx: Tx, terms: string[]) {
  return terms.map((t) => {
    const tokens = t.split(" ").map((w) => (w.length > 3 ? w.replace(/[sx]$/, "") : w));
    const digits = tokens.filter((w) => /\d/.test(w)); // un nombre ne s'approche pas : 121 n'est pas 120
    return tx`((${tokens.map((w, i) => tx`${i ? tx`and` : tx``} p.search_text like ${"%" + w + "%"}`)}) or (length(${t}) > 3 and word_similarity(${t}, p.search_text) >= 0.5 ${digits.length ? digits.map((w) => tx`and p.search_text like ${"%" + w + "%"}`) : tx``}))`;
  }).reduce((a, b) => tx`${a} or ${b}`);
}

export async function listProducts(actor: Actor, f: Filters) {
  const limit = f.limit ?? 12, page = Math.max(1, f.page ?? 1);
  return withUser(actor, async (tx) => {
    const refs = f.q?.trim() ? await byReference(tx, actor.orgId, f.q) : [];
    const terms = f.q?.trim() && !refs.length ? await expand(tx, actor.orgId, f.q) : [];
    if (f.q?.trim() && !terms.length && !refs.length) return { items: [] as Card[], total: 0, page, pages: 0 };
    const base = tx`select ${cardColumns(tx)}, p.position, p.created_at,
        ${terms.length ? tx`greatest(${terms.map((t, i) => tx`${i ? tx`,` : tx``} word_similarity(${t}, app.norm(p.name))`)})` : tx`0`} score,
        (select count(*) from order_items oi where oi.product_id = p.id) sold
      from products p join categories c on c.id = p.category_id left join categories pc on pc.id = c.parent_id
      where p.organization_id = ${actor.orgId} and p.status = 'approved' and p.is_visible
        ${refs.length ? tx`and p.id = any(${refs}::uuid[])` : terms.length ? tx`and (${matches(tx, terms)})` : tx``}
        ${f.category ? tx`and (c.slug = ${f.category} or pc.slug = ${f.category})` : tx``}
        ${f.ids ? tx`and p.id = any(${f.ids}::uuid[])` : tx``}
        ${f.featured ? tx`and p.is_featured` : tx``} ${f.fresh ? tx`and p.is_new` : tx``}
        ${f.favorites ? tx`and exists(select 1 from favorites f where f.product_id = p.id and f.user_id = app.uid())` : tx``}
        ${f.criteria?.length ? tx`and (select count(*) from product_criteria x join sustainability_criteria s on s.id = x.criterion_id where x.product_id = p.id and s.code = any(${f.criteria})) = ${f.criteria.length}` : tx``}`;
    const order = { "prix-asc": tx`"unitCents" asc`, "prix-desc": tx`"unitCents" desc`, nom: tx`name asc`, nouveautes: tx`"isNew" desc, created_at desc` }[f.sort ?? ""] ?? (terms.length ? tx`score desc, position` : tx`position`);
    const rows = await tx<(Card & { total: number })[]>`select *, count(*) over()::int total from (${base}) x
      where true ${f.min != null ? tx`and "unitCents" >= ${f.min}` : tx``} ${f.max != null ? tx`and "unitCents" <= ${f.max}` : tx``}
        ${f.stock ? tx`and ("supplyMode" not in ('stock','stock_reserved') or available >= "min")` : tx``}
      order by ${order}, id limit ${limit} offset ${(page - 1) * limit}`;
    const total = rows[0]?.total ?? 0;
    return { items: rows as Card[], total, page, pages: Math.ceil(total / limit) };
  });
}

/** Articles les plus commandés dans l'organisation sur 12 mois (agrégat sans donnée personnelle). */
export async function frequentProducts(actor: Actor, limit = 4) {
  const ids = await withUser(actor, async (tx) => (await tx<{ id: string }[]>`select id from app.top_products(${limit}) as id`).map((r) => r.id));
  const { items } = await listProducts(actor, { ids, limit });
  return ids.map((id) => items.find((i) => i.id === id)).filter((x): x is Card => !!x);
}

export const listCategories = (actor: Actor) => withUser(actor, (tx) => tx<{ id: string; slug: string; name: string; description: string | null; parent: string | null; n: number; image: string | null }[]>`
  select c.id, c.slug, c.name, c.description, pc.slug parent,
    (select count(*)::int from products p join categories k on k.id = p.category_id where (k.id = c.id or k.parent_id = c.id) and p.status = 'approved' and p.is_visible) n,
    (select i.storage_path from product_images i join products p on p.id = i.product_id join categories k on k.id = p.category_id where (k.id = c.id or k.parent_id = c.id) and p.status = 'approved' order by p.is_featured desc, p.position, i.position limit 1) image
  from categories c left join categories pc on pc.id = c.parent_id where c.organization_id = ${actor.orgId} and c.is_active order by c.position`);
export const listCriteria = (actor: Actor) => withUser(actor, (tx) => tx<{ code: string; label: string; description: string | null }[]>`select code, label, description from sustainability_criteria where organization_id = ${actor.orgId} and is_active order by label`);

export type ProductDetail = Card & {
  description: string; characteristics: { label: string; value: string }[]; dimensions: string | null; marking: string | null; packagingUnit: string | null; leadMin: number; leadMax: number;
  shippingInfo: string | null; isDemo: boolean; customizable: boolean; categorySlug: string;
  variantList: { id: string; sku: string; label: string; color: string | null; hex: string | null; size: string | null; delta: number; available: number }[];
  images: { id: string; path: string; alt: string; color: string | null }[]; tiers: { minQty: number; unitCents: number }[];
  documents: { id: string; kind: string; title: string; fileId: string | null; isDemo: boolean }[];
  rse: { materials: string; recycled: number | null; recycledNote: string | null; origin: string | null; packaging: string | null; durability: string | null; verifiedAt: string | null } | null;
  certifications: { name: string; number: string; issuer: string | null; validUntil: string | null }[];
  components: { name: string; label: string; quantity: number; slug: string; image: string | null }[];
};
export const getProduct = (actor: Actor, slug: string) => withUser(actor, async (tx) => {
  const [p] = await tx<ProductDetail[]>`select ${cardColumns(tx)}, p.description, p.characteristics, p.dimensions, p.marking, p.packaging_unit "packagingUnit", p.lead_min_days "leadMin", p.lead_max_days "leadMax",
      p.shipping_info "shippingInfo", p.is_demo "isDemo", p.is_customizable customizable, c.slug "categorySlug"
    from products p join categories c on c.id = p.category_id where p.organization_id = ${actor.orgId} and p.slug = ${slug} and p.status = 'approved' and p.is_visible`;
  if (!p) return null;
  const variantList = await tx<ProductDetail["variantList"]>`select id, sku, label, color_name color, color_hex hex, size_label size, price_delta_cents delta, ${p.isKit ? tx`${p.available}::int` : tx`app.variant_available(id)`} available from product_variants where product_id = ${p.id} and is_active order by position`;
  const images = await tx<ProductDetail["images"]>`select id, storage_path path, alt, color_name color from product_images where product_id = ${p.id} order by position`;
  const tiers = await tx<ProductDetail["tiers"]>`select min_qty "minQty", unit_price_cents "unitCents" from price_tiers where product_id = ${p.id} order by min_qty`;
  const documents = await tx<ProductDetail["documents"]>`select id, kind, title, file_id "fileId", is_demo "isDemo" from product_documents where product_id = ${p.id} and is_client_visible order by created_at`;
  const [rse] = await tx<NonNullable<ProductDetail["rse"]>[]>`select main_materials materials, recycled_percent recycled, recycled_justification "recycledNote", origin_country origin, packaging, durability, verified_at::text "verifiedAt" from product_sustainability where product_id = ${p.id}`;
  const certifications = await tx<ProductDetail["certifications"]>`select name, certificate_number number, issuer, valid_until::text "validUntil" from product_certifications where product_id = ${p.id} and is_verified and (valid_until is null or valid_until >= current_date)`;
  const components = await tx<ProductDetail["components"]>`select pr.name, v.label, k.quantity, pr.slug, (select i.storage_path from product_images i where i.product_id = pr.id and (i.color_name = v.color_name or v.color_name is null) order by position limit 1) image
    from kit_items k join product_variants v on v.id = k.variant_id join products pr on pr.id = v.product_id where k.kit_product_id = ${p.id} order by pr.name`;
  return { ...p, variantList, images, tiers, documents, rse: rse ?? null, certifications, components };
});

export async function relatedProducts(actor: Actor, productId: string, category: string) {
  const same = (await listProducts(actor, { category, limit: 5 })).items.filter((i) => i.id !== productId);
  if (same.length >= 4) return same.slice(0, 4);
  const more = (await listProducts(actor, { featured: true, limit: 8 })).items.filter((i) => i.id !== productId && !same.some((x) => x.id === i.id));
  return [...same, ...more].slice(0, 4);
}
export const toggleFavorite = (actor: Actor, productId: string) => withUser(actor, async (tx) => {
  const del = await tx`delete from favorites where user_id = ${actor.userId} and product_id = ${productId} returning 1`;
  if (!del.length) await tx`insert into favorites (user_id, product_id) values (${actor.userId}, ${productId}) on conflict do nothing`;
  return { favorite: !del.length };
});
