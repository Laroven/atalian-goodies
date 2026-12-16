import "server-only";
import { z } from "zod";
import { parseCsv } from "@/domain/csv";
import { DomainError } from "@/domain/errors";
import { parseEuros } from "@/domain/money";
import type { Session } from "../auth/accounts";
import { withService, withUser, type Tx } from "../db";
import { audit } from "./audit";

const money = z.union([z.number().int().min(0), z.string().transform((v, c) => { const n = parseEuros(v); if (n === null) c.addIssue({ code: "custom", message: "Montant invalide (ex. 12,50)." }); return n ?? 0; })]);
const int = (min: number, msg = "Nombre entier attendu.") => z.coerce.number(msg).int(msg).min(min, msg);
const slugify = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
export const productSchema = z.object({
  id: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  name: z.string().trim().min(3, "Nom trop court.").max(140), ref: z.string().trim().min(2, "Référence attendue.").max(40), categoryId: z.uuid("Choisissez une catégorie."),
  short: z.string().trim().max(240), description: z.string().trim().max(5000), dimensions: z.string().trim().max(160), marking: z.string().trim().max(200), packagingUnit: z.string().trim().max(80),
  supplyMode: z.enum(["stock", "stock_reserved", "made_to_order", "supplier", "preorder"]), minQuantity: int(1), multiple: int(1), leadMin: int(0), leadMax: int(0),
  approval: z.enum(["inherit", "yes", "no"]), customizable: z.boolean(), visible: z.boolean(), featured: z.boolean(), isNew: z.boolean(), synonyms: z.string().trim().max(400), shippingInfo: z.string().trim().max(400),
  characteristics: z.array(z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(200) })).max(20),
  tiers: z.array(z.object({ minQty: int(1), unitCents: money })).min(1, "Ajoutez au moins un palier de prix.").refine((t) => new Set(t.map((x) => x.minQty)).size === t.length, "Deux paliers ont la même quantité."),
  variants: z.array(z.object({ id: z.string(), sku: z.string().trim().min(2, "SKU attendu.").max(60), label: z.string().trim().min(1, "Libellé attendu.").max(80), color: z.string().trim().max(40), hex: z.union([z.literal(""), z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Couleur au format #RRGGBB.")]), size: z.string().trim().max(20), delta: z.coerce.number().int(), active: z.boolean() })).min(1, "Ajoutez au moins une variante."),
  costCents: z.union([z.literal("").transform(() => null), money]).nullable(), supplierId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
}).refine((p) => p.leadMax >= p.leadMin, { path: ["leadMax"], message: "Le délai maximum doit être supérieur au minimum." }).refine((p) => p.minQuantity % p.multiple === 0, { path: ["minQuantity"], message: "La quantité minimale doit être un multiple du conditionnement." });

export const saveProduct = (s: Session, i: z.output<typeof productSchema>) => withUser(s, async (tx) => {
  const cols = { category_id: i.categoryId, name: i.name, ref: i.ref, short_description: i.short, description: i.description, dimensions: i.dimensions || null, marking: i.marking || null, packaging_unit: i.packagingUnit || null, supply_mode: i.supplyMode, min_quantity: i.minQuantity, order_multiple: i.multiple, lead_min_days: i.leadMin, lead_max_days: i.leadMax,
    requires_approval: i.approval === "inherit" ? null : i.approval === "yes", is_customizable: i.customizable, is_visible: i.visible, is_featured: i.featured, is_new: i.isNew, synonyms: i.synonyms, shipping_info: i.shippingInfo || null, characteristics: tx.json(i.characteristics) };
  if (!(await tx`select 1 from categories where id = ${i.categoryId} and organization_id = ${s.orgId}`).length) throw new DomainError("Catégorie introuvable.");
  let id = i.id;
  const before = id ? (await tx`select name, min_quantity, (select jsonb_agg(jsonb_build_array(min_qty, unit_price_cents) order by min_qty) from price_tiers t where t.product_id = products.id) tarifs from products where id = ${id} and organization_id = ${s.orgId}`)[0] : null;
  if (id) { if (!before) throw new DomainError("Produit introuvable.", "not_found"); await tx`update products set ${tx(cols as never)} where id = ${id}`; }
  else {
    // L'identifiant est fourni par l'application : RETURNING relirait la ligne à travers une politique RLS qui ne la voit pas encore.
    id = crypto.randomUUID();
    await tx`insert into products ${tx({ id, organization_id: s.orgId, slug: `${slugify(i.name)}-${slugify(i.ref)}`, ...cols } as never)}`;
  }
  await tx`delete from price_tiers where product_id = ${id}`;
  for (const t of i.tiers) await tx`insert into price_tiers (product_id, min_qty, unit_price_cents) values (${id}, ${t.minQty}, ${t.unitCents})`;
  const keep = i.variants.map((v) => v.id).filter((v) => z.uuid().safeParse(v).success);
  // Une variante retirée est désactivée, jamais supprimée : les commandes et stocks passés s'y réfèrent.
  await tx`update product_variants set is_active = false where product_id = ${id} and not (id = any(${keep}::uuid[]))`;
  for (const [pos, v] of i.variants.entries()) {
    const row = { sku: v.sku, label: v.label, color_name: v.color || null, color_hex: v.hex || null, size_label: v.size || null, price_delta_cents: v.delta, is_active: v.active, position: pos };
    if (keep.includes(v.id)) await tx`update product_variants set ${tx(row)} where id = ${v.id} and product_id = ${id}`;
    else await tx`insert into product_variants ${tx({ product_id: id, ...row })}`;
  }
  if (s.permissions.has("catalog.costs")) await tx`insert into product_costs (product_id, supplier_id, purchase_price_cents) values (${id}, ${i.supplierId}, ${i.costCents}) on conflict (product_id) do update set supplier_id = excluded.supplier_id, purchase_price_cents = excluded.purchase_price_cents`;
  return { id, before };
}).then(async ({ id, before }) => {
  await withService((tx) => audit(tx, s, before ? "product.updated" : "product.created", "product", id, { ref: i.ref, avant: before, tarifs: i.tiers }));
  return { id };
});

export const rseSchema = z.object({
  productId: z.uuid(), materials: z.string().trim().min(2, "Indiquez les matières principales.").max(300), recycled: z.union([z.literal("").transform(() => null), int(0).pipe(z.number().max(100))]), recycledNote: z.string().trim().max(500), origin: z.string().trim().max(120), packaging: z.string().trim().max(300), durability: z.string().trim().max(300), note: z.string().trim().max(500), criteria: z.array(z.uuid()),
}).refine((r) => r.recycled === null || r.recycledNote.length > 4, { path: ["recycledNote"], message: "Un pourcentage recyclé doit être justifié." });
export const saveRse = async (s: Session, i: z.output<typeof rseSchema>) => {
  await writeRse(s, i);
  await withService((tx) => audit(tx, s, "product.rse_updated", "product", i.productId, { part_recyclee: i.recycled, criteres: i.criteria.length }));
};
const writeRse = (s: Session, i: z.output<typeof rseSchema>) => withUser(s, async (tx) => {
  // Toute modification du dossier remet la vérification à zéro : le produit repasse en attente s'il était validé.
  await tx`update products set status = 'pending_review' where id = ${i.productId} and status = 'approved'`;
  await tx`insert into product_sustainability (product_id, main_materials, recycled_percent, recycled_justification, origin_country, packaging, durability, review_note) values (${i.productId}, ${i.materials}, ${i.recycled}, ${i.recycledNote || null}, ${i.origin || null}, ${i.packaging || null}, ${i.durability || null}, ${i.note || null})
    on conflict (product_id) do update set main_materials = excluded.main_materials, recycled_percent = excluded.recycled_percent, recycled_justification = excluded.recycled_justification, origin_country = excluded.origin_country, packaging = excluded.packaging, durability = excluded.durability, review_note = excluded.review_note, verified_at = null, verified_by = null`;
  await tx`delete from product_criteria where product_id = ${i.productId}`;
  for (const c of new Set(i.criteria)) await tx`insert into product_criteria values (${i.productId}, ${c})`;
});
export const setProductStatus = (s: Session, id: string, to: "draft" | "pending_review" | "approved" | "rejected" | "archived", note: string) => withService(async (tx) => {
  const [p] = await tx<{ status: string; name: string }[]>`select status, name from products where id = ${id} and organization_id = ${s.orgId} for update`;
  if (!p) throw new DomainError("Produit introuvable.", "not_found");
  const review = to === "approved" || to === "rejected";
  if (review && !s.permissions.has("sustainability.review")) throw new DomainError("La vérification RSE est réservée aux personnes habilitées.", "forbidden");
  if (!review && !s.permissions.has("catalog.manage")) throw new DomainError("Vous n'avez pas les droits nécessaires.", "forbidden");
  const allowed: Record<string, string[]> = { draft: ["pending_review", "archived"], pending_review: ["approved", "rejected", "draft", "archived"], approved: ["archived", "pending_review"], rejected: ["draft", "archived"], archived: ["draft"] };
  if (!allowed[p.status]!.includes(to)) throw new DomainError("Ce changement de statut n'est pas possible.", "conflict");
  if (to === "rejected" && note.trim().length < 3) throw new DomainError("Indiquez le motif du refus.");
  if (to === "approved") await tx`update product_sustainability set verified_at = current_date, verified_by = ${s.userId}, next_review_at = current_date + 365 where product_id = ${id}`;
  if (note.trim()) await tx`update product_sustainability set review_note = ${note.trim()} where product_id = ${id}`;
  await tx`update products set status = ${to} where id = ${id}`;
  await audit(tx, s, "product.status", "product", id, { de: p.status, vers: to, note });
});
export const duplicateProduct = (s: Session, id: string) => withService(async (tx) => {
  const nid = crypto.randomUUID(), sfx = nid.slice(0, 4).toUpperCase();
  const r = await tx`insert into products (id, organization_id, category_id, ref, slug, name, short_description, description, characteristics, dimensions, marking, supply_mode, min_quantity, order_multiple, packaging_unit, lead_min_days, lead_max_days, requires_approval, is_customizable, is_kit, shipping_info, synonyms, is_demo)
    select ${nid}, organization_id, category_id, ref || '-' || ${sfx}, slug || '-' || ${sfx.toLowerCase()}, name || ' (copie)', short_description, description, characteristics, dimensions, marking, supply_mode, min_quantity, order_multiple, packaging_unit, lead_min_days, lead_max_days, requires_approval, is_customizable, is_kit, shipping_info, synonyms, is_demo from products where id = ${id} and organization_id = ${s.orgId} returning 1`;
  if (!r.length) throw new DomainError("Produit introuvable.", "not_found");
  await tx`insert into price_tiers (product_id, min_qty, unit_price_cents) select ${nid}, min_qty, unit_price_cents from price_tiers where product_id = ${id}`;
  await tx`insert into product_variants (product_id, sku, label, color_name, color_hex, size_label, price_delta_cents, position) select ${nid}, sku || '-' || ${sfx}, label, color_name, color_hex, size_label, price_delta_cents, position from product_variants where product_id = ${id} and is_active`;
  await tx`insert into product_images (product_id, color_name, storage_path, alt, position) select ${nid}, color_name, storage_path, alt, position from product_images where product_id = ${id}`;
  await tx`insert into kits select ${nid}, audience, notes from kits where product_id = ${id}`;
  await tx`insert into kit_items (kit_product_id, variant_id, quantity) select ${nid}, variant_id, quantity from kit_items where kit_product_id = ${id}`;
  await audit(tx, s, "product.duplicated", "product", nid, { source: id });
  return { id: nid };
});
const owned = async (tx: Tx, s: Session, id: string) => { if (!(await tx`select 1 from products where id = ${id} and organization_id = ${s.orgId}`).length) throw new DomainError("Produit introuvable.", "not_found"); };
export const addProductImage = (s: Session, productId: string, fileId: string, color: string, alt: string) => withService(async (tx) => {
  await owned(tx, s, productId);
  const [f] = await tx<{ storage_path: string }[]>`select storage_path from files where id = ${fileId} and organization_id = ${s.orgId} and kind = 'product_image'`;
  await tx`insert into product_images (product_id, color_name, storage_path, alt, position) values (${productId}, ${color || null}, ${f!.storage_path}, ${alt}, (select coalesce(max(position), -1) + 1 from product_images where product_id = ${productId}))`;
  await audit(tx, s, "product.image_added", "product", productId);
});
export const removeProductImage = (s: Session, productId: string, imageId: string) => withService(async (tx) => { await owned(tx, s, productId); await tx`delete from product_images where id = ${imageId} and product_id = ${productId}`; await audit(tx, s, "product.image_removed", "product", productId); });
export const addProductDocument = (s: Session, productId: string, fileId: string, kind: "technical" | "rse_evidence" | "bat" | "certificate", title: string, clientVisible: boolean) => withService(async (tx) => {
  await owned(tx, s, productId);
  await tx`insert into product_documents (product_id, kind, title, file_id, is_client_visible) values (${productId}, ${kind}, ${title}, ${fileId}, ${clientVisible})`;
  await audit(tx, s, "product.document_added", "product", productId, { type: kind, titre: title });
});
export const certificationSchema = z.object({ productId: z.uuid(), name: z.string().trim().min(2, "Nom de la certification attendu.").max(80), number: z.string().trim().min(3, "Numéro de certificat attendu.").max(80), issuer: z.string().trim().max(120), validUntil: z.union([z.literal("").transform(() => null), z.iso.date()]), documentId: z.uuid("Associez le certificat déposé dans les documents.") });
export const addCertification = (s: Session, i: z.output<typeof certificationSchema>) => withService(async (tx) => {
  await owned(tx, s, i.productId);
  if (!(await tx`select 1 from product_documents where id = ${i.documentId} and product_id = ${i.productId} and kind = 'certificate' and file_id is not null`).length) throw new DomainError("Déposez d'abord le certificat (type « Certificat »).");
  await tx`insert into product_certifications (product_id, name, certificate_number, issuer, valid_until, document_id, is_verified) values (${i.productId}, ${i.name}, ${i.number}, ${i.issuer || null}, ${i.validUntil}, ${i.documentId}, true)`;
  await audit(tx, s, "product.certification_added", "product", i.productId, { certification: i.name, numero: i.number });
});
export const saveKit = (s: Session, productId: string, items: { variantId: string; quantity: number }[]) => withService(async (tx) => {
  const [p] = await tx`select 1 from products where id = ${productId} and organization_id = ${s.orgId} and is_kit`;
  if (!p) throw new DomainError("Kit introuvable.", "not_found");
  if (!items.length) throw new DomainError("Un kit contient au moins un article.");
  const [c] = await tx<{ n: number }[]>`select count(*)::int n from product_variants v join products x on x.id = v.product_id where v.id = any(${items.map((i) => i.variantId)}::uuid[]) and x.organization_id = ${s.orgId} and not x.is_kit`;
  if (c!.n !== items.length) throw new DomainError("Composition invalide : article en double ou inconnu.");
  await tx`insert into kits (product_id) values (${productId}) on conflict do nothing`;
  await tx`delete from kit_items where kit_product_id = ${productId}`;
  for (const i of items) await tx`insert into kit_items (kit_product_id, variant_id, quantity) values (${productId}, ${i.variantId}, ${i.quantity})`;
  await audit(tx, s, "kit.updated", "product", productId, { articles: items.length });
});
export const createKit = (s: Session, i: { name: string; ref: string; cents: number }) => withService(async (tx) => {
  const [c] = await tx<{ id: string }[]>`select id from categories where organization_id = ${s.orgId} and slug = 'kits-de-bienvenue' union all (select id from categories where organization_id = ${s.orgId} order by position limit 1) limit 1`;
  const id = crypto.randomUUID();
  await tx`insert into products (id, organization_id, category_id, ref, slug, name, is_kit) values (${id}, ${s.orgId}, ${c!.id}, ${i.ref}, ${slugify(i.name + " " + i.ref)}, ${i.name}, true)`;
  await tx`insert into kits (product_id) values (${id})`;
  await tx`insert into price_tiers (product_id, min_qty, unit_price_cents) values (${id}, 1, ${i.cents})`;
  await tx`insert into product_variants (product_id, sku, label) values (${id}, ${i.ref + "-STD"}, 'Coffret standard')`;
  await audit(tx, s, "kit.created", "product", id, { ref: i.ref });
  return { id };
});

/* — Import CSV : contrôle complet avant toute écriture, et création en brouillon uniquement — */
export const CSV_COLUMNS = ["reference", "nom", "categorie", "description_courte", "prix_ht", "quantite_min", "multiple", "variante", "sku"] as const;
export const importCatalog = (s: Session, text: string, commit: boolean) => withService(async (tx) => {
  const rows = parseCsv(text), errors: string[] = [];
  if (!rows.length) throw new DomainError("Fichier vide ou illisible.");
  if (rows.length > 2000) throw new DomainError("2 000 lignes maximum par import.");
  const missing = CSV_COLUMNS.filter((c) => !(c in rows[0]!));
  if (missing.length) throw new DomainError(`Colonnes manquantes : ${missing.join(", ")}.`);
  const cats = new Map((await tx<{ id: string; slug: string; name: string }[]>`select id, slug, name from categories where organization_id = ${s.orgId}`).flatMap((c) => [[c.slug, c.id], [c.name.toLowerCase(), c.id]]));
  const refs = new Set((await tx<{ ref: string }[]>`select ref from products where organization_id = ${s.orgId}`).map((r) => r.ref)), skus = new Set((await tx<{ sku: string }[]>`select sku from product_variants`).map((r) => r.sku));
  const products = new Map<string, { row: Record<string, string>; cat: string; cents: number; min: number; mult: number; variants: { label: string; sku: string }[] }>();
  rows.forEach((r, n) => {
    const at = `Ligne ${n + 2}`, cat = cats.get(r.categorie!.toLowerCase()), cents = parseEuros(r.prix_ht!), min = Number(r.quantite_min || 1), mult = Number(r.multiple || 1);
    if (!r.reference || !r.nom) return errors.push(`${at} : référence et nom obligatoires.`);
    if (refs.has(r.reference)) return errors.push(`${at} : la référence ${r.reference} existe déjà.`);
    if (!cat) return errors.push(`${at} : catégorie « ${r.categorie} » inconnue.`);
    if (cents === null) return errors.push(`${at} : prix « ${r.prix_ht} » invalide.`);
    if (!Number.isInteger(min) || !Number.isInteger(mult) || min < 1 || mult < 1 || min % mult) return errors.push(`${at} : quantité minimale ou multiple invalide.`);
    const sku = r.sku || r.reference;
    if (skus.has(sku)) return errors.push(`${at} : SKU ${sku} déjà utilisé.`);
    skus.add(sku);
    const p = products.get(r.reference) ?? { row: r, cat, cents, min, mult, variants: [] };
    p.variants.push({ label: r.variante || "Standard", sku }); products.set(r.reference, p);
  });
  if (errors.length || !commit) return { products: products.size, variants: [...products.values()].reduce((a, p) => a + p.variants.length, 0), errors: errors.slice(0, 50), committed: false };
  for (const [ref, p] of products) {
    const id = crypto.randomUUID();
    await tx`insert into products (id, organization_id, category_id, ref, slug, name, short_description, min_quantity, order_multiple) values (${id}, ${s.orgId}, ${p.cat}, ${ref}, ${slugify(p.row.nom + " " + ref)}, ${p.row.nom!}, ${p.row.description_courte ?? ""}, ${p.min}, ${p.mult})`;
    await tx`insert into price_tiers (product_id, min_qty, unit_price_cents) values (${id}, ${p.min}, ${p.cents})`;
    for (const [pos, v] of p.variants.entries()) await tx`insert into product_variants (product_id, sku, label, position) values (${id}, ${v.sku}, ${v.label}, ${pos})`;
  }
  await audit(tx, s, "catalog.imported", "product", null, { produits: products.size });
  return { products: products.size, variants: 0, errors: [], committed: true };
});
export type AdminProduct = { id: string; ref: string; name: string; category: string; status: string; visible: boolean; image: string | null; fromCents: number | null; supplyMode: string; isKit: boolean; variants: number; available: number; updatedAt: Date; verifiedAt: string | null };
export const listAdminProducts = (s: Session, f: { q?: string; status?: string; category?: string; kit?: boolean }) => withUser(s, (tx) => tx<AdminProduct[]>`select p.id, p.ref, p.name, c.name category, p.status, p.is_visible visible, p.supply_mode "supplyMode", p.is_kit "isKit", p.updated_at "updatedAt", (select verified_at::text from product_sustainability x where x.product_id = p.id) "verifiedAt",
  (select storage_path from product_images i where i.product_id = p.id order by position limit 1) image, (select min(unit_price_cents) from price_tiers t where t.product_id = p.id) "fromCents", (select count(*)::int from product_variants v where v.product_id = p.id and v.is_active) variants,
  case when p.is_kit then app.kit_available(p.id) else (select coalesce(sum(app.variant_available(v.id)),0)::int from product_variants v where v.product_id = p.id) end available
  from products p join categories c on c.id = p.category_id where p.organization_id = ${s.orgId} ${f.q ? tx`and (p.search_text like '%' || app.norm(${f.q}) || '%')` : tx``} ${f.status ? tx`and p.status = ${f.status}` : tx``} ${f.category ? tx`and c.id = ${f.category}` : tx``} ${f.kit !== undefined ? tx`and p.is_kit = ${f.kit}` : tx``} order by p.status = 'archived', p.ref limit 1000`);
export const getAdminProduct = (s: Session, id: string) => withUser(s, async (tx) => {
  const [p] = await tx<{ id: string; slug: string; ref: string; name: string; categoryId: string; status: string; short: string; description: string; dimensions: string | null; marking: string | null; packagingUnit: string | null; supplyMode: string; minQuantity: number; multiple: number; leadMin: number; leadMax: number; approval: boolean | null; customizable: boolean; visible: boolean; featured: boolean; isNew: boolean; isKit: boolean; synonyms: string; shippingInfo: string | null; characteristics: { label: string; value: string }[]; isDemo: boolean }[]>`
    select id, slug, ref, name, category_id "categoryId", status, short_description short, description, dimensions, marking, packaging_unit "packagingUnit", supply_mode "supplyMode", min_quantity "minQuantity", order_multiple multiple, lead_min_days "leadMin", lead_max_days "leadMax", requires_approval approval, is_customizable customizable, is_visible visible, is_featured featured, is_new "isNew", is_kit "isKit", synonyms, shipping_info "shippingInfo", characteristics, is_demo "isDemo" from products where id = ${id} and organization_id = ${s.orgId}`;
  if (!p) return null;
  const [cost] = await tx<{ supplierId: string | null; cents: number | null }[]>`select supplier_id "supplierId", purchase_price_cents cents from product_costs where product_id = ${id}`;
  const [rse] = await tx<{ materials: string; recycled: number | null; recycledNote: string | null; origin: string | null; packaging: string | null; durability: string | null; note: string | null; verifiedAt: string | null }[]>`select main_materials materials, recycled_percent recycled, recycled_justification "recycledNote", origin_country origin, packaging, durability, review_note note, verified_at::text "verifiedAt" from product_sustainability where product_id = ${id}`;
  return { ...p, cost: cost ?? null, rse: rse ?? null,
    tiers: await tx<{ minQty: number; unitCents: number }[]>`select min_qty "minQty", unit_price_cents "unitCents" from price_tiers where product_id = ${id} order by min_qty`,
    variants: await tx<{ id: string; sku: string; label: string; color: string | null; hex: string | null; size: string | null; delta: number; active: boolean }[]>`select id, sku, label, color_name color, color_hex hex, size_label size, price_delta_cents delta, is_active active from product_variants where product_id = ${id} order by position`,
    images: await tx<{ id: string; path: string; alt: string; color: string | null }[]>`select id, storage_path path, alt, color_name color from product_images where product_id = ${id} order by position`,
    documents: await tx<{ id: string; kind: string; title: string; fileId: string | null; isDemo: boolean; clientVisible: boolean }[]>`select id, kind, title, file_id "fileId", is_demo "isDemo", is_client_visible "clientVisible" from product_documents where product_id = ${id} order by created_at`,
    certifications: await tx<{ id: string; name: string; number: string | null; validUntil: string | null }[]>`select id, name, certificate_number number, valid_until::text "validUntil" from product_certifications where product_id = ${id}`,
    criteria: (await tx<{ id: string }[]>`select criterion_id id from product_criteria where product_id = ${id}`).map((r) => r.id),
    kitItems: await tx<{ variantId: string; quantity: number; available: number }[]>`select variant_id "variantId", quantity, app.variant_available(variant_id) available from kit_items where kit_product_id = ${id}` };
});
export type AdminProductDetail = NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>;
export const variantOptions = (s: Session) => withUser(s, (tx) => tx<{ id: string; label: string }[]>`select v.id, p.name || ' — ' || v.label || ' (' || v.sku || ')' label from product_variants v join products p on p.id = v.product_id where p.organization_id = ${s.orgId} and v.is_active and not p.is_kit and p.status <> 'archived' order by 2`);

/* — Vues transverses : variantes et tarifs — */
export const listVariants = (s: Session) => withUser(s, (tx) => tx<{ id: string; productId: string; product: string; ref: string; sku: string; label: string; color: string | null; hex: string | null; size: string | null; delta: number; active: boolean; available: number; isKit: boolean }[]>`select v.id, p.id "productId", p.name product, p.ref, v.sku, v.label, v.color_name color, v.color_hex hex, v.size_label size, v.price_delta_cents delta, v.is_active active, app.variant_available(v.id) available, p.is_kit "isKit" from product_variants v join products p on p.id = v.product_id where p.organization_id = ${s.orgId} and p.status <> 'archived' order by p.ref, v.position limit 5000`);
export const variantSchema = z.object({ id: z.uuid(), label: z.string().trim().min(1, "Libellé attendu.").max(80), sku: z.string().trim().min(2, "SKU attendu.").max(60), delta: z.string().transform((v, c) => { const neg = v.trim().startsWith("-"), n = parseEuros(v.replace("-", "")); if (n === null) c.addIssue({ code: "custom", message: "Montant invalide (ex. 1,50 ou -0,50)." }); return (n ?? 0) * (neg ? -1 : 1); }), active: z.boolean() });
export const saveVariant = async (s: Session, i: z.output<typeof variantSchema>) => {
  await withUser(s, async (tx) => { if (!(await tx`update product_variants set label = ${i.label}, sku = ${i.sku}, price_delta_cents = ${i.delta}, is_active = ${i.active} where id = ${i.id} returning 1`).length) throw new DomainError("Variante introuvable.", "not_found"); });
  await withService((tx) => audit(tx, s, "variant.updated", "product_variant", i.id, { sku: i.sku, ecart: i.delta, active: i.active }));
};
export type PriceRow = { id: string; ref: string; name: string; category: string; status: string; tiers: { minQty: number; unitCents: number }[]; cost: number | null; supplier: string | null };
/** Coût d'achat et fournisseur sont nuls pour toute personne sans droit « catalog.costs » : la RLS masque la ligne. */
export const listPrices = (s: Session) => withUser(s, (tx) => tx<PriceRow[]>`select p.id, p.ref, p.name, c.name category, p.status, (select coalesce(jsonb_agg(jsonb_build_object('minQty', t.min_qty, 'unitCents', t.unit_price_cents) order by t.min_qty), '[]') from price_tiers t where t.product_id = p.id) tiers, k.purchase_price_cents cost, f.name supplier from products p join categories c on c.id = p.category_id left join product_costs k on k.product_id = p.id left join suppliers f on f.id = k.supplier_id where p.organization_id = ${s.orgId} and p.status <> 'archived' order by p.ref limit 2000`);
export const tiersSchema = z.object({ productId: z.uuid(), tiers: z.array(z.object({ minQty: int(1), unitCents: money })).min(1, "Ajoutez au moins un palier.").refine((t) => new Set(t.map((x) => x.minQty)).size === t.length, "Deux paliers ont la même quantité.") });
export const saveTiers = async (s: Session, i: z.output<typeof tiersSchema>) => {
  const before = await withUser(s, async (tx) => {
    if (!(await tx`select 1 from products where id = ${i.productId} and organization_id = ${s.orgId}`).length) throw new DomainError("Produit introuvable.", "not_found");
    const old = await tx`select min_qty, unit_price_cents from price_tiers where product_id = ${i.productId} order by min_qty`;
    await tx`delete from price_tiers where product_id = ${i.productId}`;
    for (const t of i.tiers) await tx`insert into price_tiers (product_id, min_qty, unit_price_cents) values (${i.productId}, ${t.minQty}, ${t.unitCents})`;
    return old.map((o) => [o.min_qty, o.unit_price_cents]);
  });
  await withService((tx) => audit(tx, s, "price.updated", "product", i.productId, { avant: before, apres: i.tiers.map((t) => [t.minQty, t.unitCents]) }));
};
