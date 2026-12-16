/** Jeu de démonstration entièrement fictif. Refuse de s'exécuter en production. */
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { orderTotals, shippingFee, unitPrice, type Tier } from "../../src/domain/pricing.ts";
import { deriveOrderStatus, type ItemStatus } from "../../src/domain/order-state.ts";
import { hashPassword } from "../../src/server/auth/crypto.ts";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "./demo-accounts.ts";
import { COLORS, KITS, PRODUCTS } from "./demo-products.ts";
import { organizationDefaults } from "./reference.ts";

const STORAGE = path.resolve(import.meta.dirname, "../../storage");
/** Générateur déterministe : les données sont identiques à chaque réinitialisation. */
let seed = 20261216;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]!;
const day = 86_400_000;

export async function seedDemo(url: string) {
  if (process.env.APP_ENV === "production") throw new Error("Données de démonstration interdites en production");
  const sql = postgres(url, { max: 1, types: { bigint: { to: 20, from: [20], parse: Number, serialize: String } } });
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  try {
    await sql.begin(async (tx) => {
      const one = async (q: Promise<readonly Record<string, unknown>[]>) => (await q)[0]!.id as string;
      const org = await one(tx`insert into organizations (name, slug, kind) values ('ATALIAN', 'atalian', 'client') returning id`);
      const fany = await one(tx`insert into organizations (name, slug, kind) values ('Fanystyle', 'fanystyle', 'provider') returning id`);
      const other = await one(tx`insert into organizations (name, slug, kind) values ('Client Témoin (démo)', 'client-temoin', 'client') returning id`);
      const entity = await one(tx`insert into legal_entities (organization_id, name, registration_number) values (${org}, 'Entité juridique A (démo)', 'SIREN à renseigner') returning id`);
      const entityB = await one(tx`insert into legal_entities (organization_id, name, registration_number) values (${org}, 'Entité juridique B (démo)', 'SIREN à renseigner') returning id`);

      /* Structure : libellés provisoires, à remplacer par l'organisation réelle d'ATALIAN */
      const regions: Record<string, string> = {}, agencies: Record<string, { id: string; region: string; cc: string; addr: string; entity: string; name: string; city: string; cp: string; regionName: string }> = {};
      for (const [code, name, list] of [
        ["SIEGE", "Siège", [["SIEGE-01", "Siège (démo)", "75000", "Paris"]]],
        ["IDF", "Île-de-France", [["IDF-01", "Agence Paris Ouest (démo)", "92000", "Nanterre"], ["IDF-02", "Agence Paris Est (démo)", "93100", "Montreuil"]]],
        ["AURA", "Auvergne-Rhône-Alpes", [["AURA-01", "Agence Lyon (démo)", "69000", "Lyon"], ["AURA-02", "Agence Grenoble (démo)", "38000", "Grenoble"]]],
        ["HDF", "Hauts-de-France", [["HDF-01", "Agence Lille (démo)", "59000", "Lille"]]],
        ["PACA", "Provence-Alpes-Côte d'Azur", [["PACA-01", "Agence Marseille (démo)", "13000", "Marseille"], ["PACA-02", "Agence Nice (démo)", "06000", "Nice"]]],
        ["NAQ", "Nouvelle-Aquitaine", [["NAQ-01", "Agence Bordeaux (démo)", "33000", "Bordeaux"]]],
      ] as [string, string, string[][]][]) {
        const r = (regions[code] = await one(tx`insert into regions (organization_id, code, name) values (${org}, ${code}, ${name}) returning id`));
        for (const [ac, an, cp, city] of list) {
          const ent = ["PACA", "NAQ"].includes(code) ? entityB : entity;
          const a = await one(tx`insert into agencies (organization_id, region_id, legal_entity_id, code, name) values (${org}, ${r}, ${ent}, ${ac!}, ${an!}) returning id`);
          const cc = await one(tx`insert into cost_centers (organization_id, agency_id, code, name) values (${org}, ${a}, ${"CC-" + ac}, ${"Centre de coût " + ac}) returning id`);
          const addr = await one(tx`insert into addresses (organization_id, kind, region_id, agency_id, label, recipient, line1, postal_code, city)
            values (${org}, ${code === "SIEGE" ? "hq" : "agency"}, ${r}, ${a}, ${an!}, 'Accueil', '1 rue de la Démonstration', ${cp!}, ${city!}) returning id`);
          agencies[ac!] = { id: a, region: r, cc, addr, entity: ent, name: an!, city: city!, cp: cp!, regionName: name };
        }
      }
      for (const [code, r] of Object.entries(regions)) await tx`insert into billing_entities (organization_id, legal_entity_id, name, region_id, line1, postal_code, city, is_default)
        values (${org}, ${["PACA", "NAQ"].includes(code) ? entityB : entity}, ${"Facturation " + code + " (démo)"}, ${r}, '1 rue de la Démonstration', '00000', 'À renseigner', ${code === "SIEGE"})`;
      for (const [i, [n, d, fee, free, a, b]] of ([["Livraison standard", "Vers une agence ou le siège", 1290, 30000, 2, 4], ["Livraison groupée régionale", "Une tournée par semaine et par région", 690, 15000, 5, 8], ["Retrait chez Fanystyle", "Sur rendez-vous", 0, null, 1, 2]] as [string, string, number, number | null, number, number][]).entries())
        await tx`insert into shipping_methods (organization_id, name, description, fee_cents, free_from_cents, lead_min_days, lead_max_days, position) values (${org}, ${n}, ${d}, ${fee}, ${free}, ${a}, ${b}, ${i})`;

      /* Comptes */
      const users: Record<string, { id: string; name: string; agency?: string }> = {};
      for (const a of DEMO_ACCOUNTS) {
        const side = a.role.startsWith("fanystyle") ? fany : org, ag = "agency" in a ? agencies[a.agency] : undefined;
        const id = await one(tx`insert into profiles (organization_id, email, username, full_name, job_title, status, is_demo) values (${side}, ${a.username + "@demo.invalid"}, ${a.username}, ${a.name}, ${a.job}, 'active', true) returning id`);
        await tx`insert into memberships (user_id, organization_id, role_id, region_id, agency_id, cost_center_id) select ${id}, ${org}, id, ${ag?.region ?? null}, ${ag?.id ?? null}, ${ag?.cc ?? null} from roles where key = ${a.role}`;
        await tx`insert into local_credentials (user_id, password_hash) values (${id}, ${passwordHash})`;
        users[a.username] = { id, name: a.name, agency: "agency" in a ? a.agency : undefined };
      }
      // Collaborateurs supplémentaires sans mot de passe : ils alimentent l'historique, personne ne peut s'y connecter.
      for (const [i, ac] of Object.keys(agencies).entries()) {
        const id = await one(tx`insert into profiles (organization_id, email, username, full_name, job_title, status, is_demo) values (${org}, ${`profil${i + 1}@demo.invalid`}, ${`profil${i + 1}`}, ${`Collaborateur Démo ${i + 1}`}, 'Profil fictif', 'active', true) returning id`);
        await tx`insert into memberships (user_id, organization_id, role_id, region_id, agency_id, cost_center_id) select ${id}, ${org}, id, ${agencies[ac]!.region}, ${agencies[ac]!.id}, ${agencies[ac]!.cc} from roles where key = 'collaborateur'`;
        users[`profil${i + 1}`] = { id, name: `Collaborateur Démo ${i + 1}`, agency: ac };
      }
      const admin = users["admin.fanystyle"]!;

      /* Second client : sert uniquement à prouver l'isolation des données */
      const oUser = await one(tx`insert into profiles (organization_id, email, username, full_name, status, is_demo) values (${other}, 'temoin@demo.invalid', 'temoin', 'Utilisateur Témoin', 'active', true) returning id`);
      await tx`insert into memberships (user_id, organization_id, role_id) select ${oUser}, ${other}, id from roles where key = 'admin_atalian'`;
      await tx`insert into local_credentials values (${oUser}, ${passwordHash})`;

      /* Catalogue */
      const cats: Record<string, string> = {};
      for (const [i, [slug, name, parent, desc, appr]] of ([
        ["bureau", "Bureau", null, "Carnets, notes et accessoires du quotidien."], ["ecriture", "Écriture", null, "Stylos et crayons."], ["textile", "Textile", null, "Tenues et accessoires à porter."],
        ["bagagerie", "Bagagerie", null, "Sacs, cabas et housses."], ["boisson", "Boisson", null, "Gourdes, mugs et repas nomades."], ["evenementiel", "Événementiel", null, "Accueil, salons et journées internes."],
        ["kits-de-bienvenue", "Kits de bienvenue", null, "Coffrets prêts à remettre."], ["supports-de-communication", "Supports de communication", null, "Kakémonos, oriflammes et signalétique."],
        ["kakemonos", "Kakémonos", "supports-de-communication", "Validation obligatoire par le service communication.", true], ["signaletique", "Signalétique", "supports-de-communication", "Oriflammes et comptoirs."],
      ] as [string, string, string | null, string, boolean?][]).entries())
        cats[slug] = await one(tx`insert into categories (organization_id, parent_id, slug, name, description, position, requires_approval) values (${org}, ${parent ? cats[parent]! : null}, ${slug}, ${name}, ${desc}, ${i}, ${appr ?? false}) returning id`);
      const crit: Record<string, string> = {};
      for (const [c, l, d] of [["recycle", "Matière recyclée", "Part de matière recyclée déclarée par le fournisseur."], ["biosource", "Matière biosourcée", "Matière première d'origine végétale."], ["reutilisable", "Réutilisable", "Remplace un usage jetable."], ["durable", "Conçu pour durer", "Robustesse et usage prolongé."], ["rechargeable", "Rechargeable", "Consommable remplaçable."]] as const)
        crit[c] = await one(tx`insert into sustainability_criteria (organization_id, code, label, description) values (${org}, ${c}, ${l}, ${d}) returning id`);
      const suppliers: string[] = [];
      for (const n of ["Fournisseur Démo A", "Fournisseur Démo B", "Atelier Démo C"]) suppliers.push(await one(tx`insert into suppliers (organization_id, name, contact_name, email, is_demo) values (${org}, ${n}, 'Contact fictif', 'fournisseur@demo.invalid', true) returning id`));
      const wh = await one(tx`insert into warehouses (organization_id, code, name) values (${org}, 'FANY', 'Entrepôt Fanystyle (démo)') returning id`);
      const wh2 = await one(tx`insert into warehouses (organization_id, code, name) values (${org}, 'RES', 'Réserve ATALIAN (démo)') returning id`);

      type V = { id: string; sku: string; label: string; color: string; img: string };
      const made: Record<string, { id: string; ref: string; name: string; tiers: Tier[]; min: number; mult: number; mode: string; lead: [number, number]; approval: boolean; variants: V[]; kit?: { v: V; slug: string; q: number }[] }> = {};
      const dossier = async (id: string, mat: string, recycled: number | undefined, pack: string) => {
        await tx`insert into product_sustainability (product_id, main_materials, recycled_percent, recycled_justification, origin_country, packaging, durability, verified_at, verified_by, next_review_at, review_note)
          values (${id}, ${mat}, ${recycled ?? null}, ${recycled ? "Valeur fictive de démonstration, sans déclaration fournisseur réelle." : null}, 'À confirmer avec le fournisseur', ${pack}, 'Conçu pour un usage répété (à documenter)', current_date - 20, ${users["admin.atalian"]!.id}, current_date + 345, 'Dossier fictif de démonstration.')`;
        await tx`insert into product_documents (product_id, kind, title, is_demo) values (${id}, 'rse_evidence', 'Justificatif fictif — démonstration', true)`;
        await tx`update products set status = 'approved' where id = ${id}`;
      };
      const addImages = async (id: string, slug: string, colors: string[], name: string) => {
        let pos = 0;
        for (const c of colors) {
          await tx`insert into product_images (product_id, color_name, storage_path, alt, position) values (${id}, ${COLORS[c]![0]}, ${`demo/products/${slug}--${c}--main.webp`}, ${`${name}, coloris ${COLORS[c]![0].toLowerCase()}`}, ${pos++})`;
          const d = `demo/products/${slug}--${c}--detail.webp`;
          if (existsSync(path.join(STORAGE, d))) await tx`insert into product_images (product_id, color_name, storage_path, alt, position) values (${id}, ${COLORS[c]![0]}, ${d}, ${`${name}, détail du marquage`}, ${pos++})`;
        }
      };
      const r2 = (n: number) => Math.max(1, Math.round(n));
      for (const [i, p] of PRODUCTS.entries()) {
        const ref = `ATL-${String(101 + i)}`, mult = p.mult ?? 1, mode = p.mode ?? "stock", lead = p.lead ?? [3, 5], demand = p.cat === "kakemonos" || p.cat === "signaletique";
        const id = await one(tx`insert into products (organization_id, category_id, ref, slug, name, short_description, description, characteristics, dimensions, marking, supply_mode, min_quantity, order_multiple, packaging_unit, lead_min_days, lead_max_days, is_customizable, is_featured, is_new, synonyms, position, is_demo, shipping_info)
          values (${org}, ${cats[p.cat]!}, ${ref}, ${p.slug}, ${p.name}, ${p.short}, ${p.desc}, ${tx.json((p.specs ?? []).map(([label, value]) => ({ label, value })))}, ${p.dim}, ${p.marking}, ${mode}, ${p.min}, ${mult}, ${demand ? "À l'unité" : `Par ${mult}`}, ${lead[0]}, ${lead[1]}, ${p.custom ?? false}, ${p.featured ?? false}, ${p.isNew ?? false}, ${p.syn ?? ""}, ${i}, true, 'Expédition depuis l''atelier Fanystyle. Délais et conditions provisoires.') returning id`);
        const steps = demand ? [[1, 1], [3, 0.94], [10, 0.88]] : [[p.min, 1], [p.min * 4, 0.92], [p.min * 10, 0.84], [p.min * 20, 0.77]];
        const tiers = steps.map(([q, k]) => ({ minQty: q!, unitCents: r2(p.price * k!) }));
        for (const t of tiers) await tx`insert into price_tiers (product_id, min_qty, unit_price_cents) values (${id}, ${t.minQty}, ${t.unitCents})`;
        await tx`insert into product_costs (product_id, supplier_id, supplier_ref, purchase_price_cents, notes) values (${id}, ${pick(suppliers)}, ${"F-" + ref}, ${r2(p.price * 0.58)}, 'Coût fictif')`;
        for (const c of p.criteria) await tx`insert into product_criteria values (${id}, ${crit[c]!})`;
        const variants: V[] = []; let pos = 0;
        for (const c of p.colors) for (const s of p.sizes ?? [null]) {
          const label = s ? `${COLORS[c]![0]} — ${s}` : COLORS[c]![0], sku = `${ref}-${c.slice(0, 3).toUpperCase()}${s ? "-" + s : ""}`;
          const v = await one(tx`insert into product_variants (product_id, sku, label, color_name, color_hex, size_label, position) values (${id}, ${sku}, ${label}, ${COLORS[c]![0]}, ${COLORS[c]![1]}, ${s}, ${pos++}) returning id`);
          variants.push({ id: v, sku, label, color: c, img: `demo/products/${p.slug}--${c}--main.webp` });
          if (mode === "stock") {
            const rupture = ["housse-ordinateur"].includes(p.slug), bas = ["parapluie", "lunch-box"].includes(p.slug);
            const q = rupture ? 0 : bas ? p.min * 2 : p.min * (12 + Math.floor(rnd() * 30)) + 200;
            await tx`insert into inventory (variant_id, warehouse_id, physical, alert_threshold) values (${v}, ${wh}, ${q}, ${p.min * 4})`;
            if (q) await tx`insert into inventory_movements (organization_id, variant_id, warehouse_id, type, delta_physical, reason, actor_id, actor_label, at) values (${org}, ${v}, ${wh}, 'receipt', ${q}, 'Stock initial de démonstration', ${admin.id}, ${admin.name}, now() - interval '200 days')`;
          }
        }
        await addImages(id, p.slug, p.colors, p.name);
        await dossier(id, p.mat, p.recycled, p.pack ?? "Conditionnement groupé, sans sachet individuel (à confirmer)");
        made[p.slug] = { id, ref, name: p.name, tiers, min: p.min, mult, mode, lead: lead as [number, number], approval: p.cat === "kakemonos", variants };
      }
      for (const [i, k] of KITS.entries()) {
        const ref = `ATL-K${String(i + 1).padStart(2, "0")}`;
        const id = await one(tx`insert into products (organization_id, category_id, ref, slug, name, short_description, description, dimensions, marking, supply_mode, min_quantity, is_kit, is_featured, synonyms, position, is_demo, shipping_info)
          values (${org}, ${cats["kits-de-bienvenue"]!}, ${ref}, ${k.slug}, ${k.name}, ${k.short}, ${k.desc}, 'Coffret 33 × 24 × 12 cm', 'Coffret et contenu aux couleurs ATALIAN', 'stock', 1, true, true, 'welcome pack onboarding coffret accueil cadeau', ${50 + i}, true, 'Coffret assemblé à la commande.') returning id`);
        await tx`insert into kits (product_id, audience) values (${id}, ${k.audience})`;
        const kit = [];
        for (const [slug, color, q] of k.items) { const v = made[slug]!.variants.find((x) => x.color === color)!; await tx`insert into kit_items (kit_product_id, variant_id, quantity) values (${id}, ${v.id}, ${q})`; kit.push({ v, slug, q }); }
        const tiers = [{ minQty: 1, unitCents: k.price }, { minQty: 25, unitCents: r2(k.price * 0.94) }, { minQty: 100, unitCents: r2(k.price * 0.88) }];
        for (const t of tiers) await tx`insert into price_tiers (product_id, min_qty, unit_price_cents) values (${id}, ${t.minQty}, ${t.unitCents})`;
        for (const c of ["reutilisable", "durable"]) await tx`insert into product_criteria values (${id}, ${crit[c]!})`;
        const v = await one(tx`insert into product_variants (product_id, sku, label, color_name, color_hex) values (${id}, ${ref + "-STD"}, 'Coffret standard', ${COLORS[k.color]![0]}, ${COLORS[k.color]![1]}) returning id`);
        await addImages(id, k.slug, [k.color], k.name);
        await dossier(id, "Voir la composition du kit", undefined, "Coffret carton réutilisable (à confirmer)");
        made[k.slug] = { id, ref, name: k.name, tiers, min: 1, mult: 1, mode: "stock", lead: [3, 5], approval: false, variants: [{ id: v, sku: ref + "-STD", label: "Coffret standard", color: k.color, img: `demo/products/${k.slug}--${k.color}--main.webp` }], kit };
      }
      // Deux fiches non publiées : elles illustrent le circuit de vérification RSE.
      await tx`insert into products (organization_id, category_id, ref, slug, name, short_description, status, is_demo) values (${org}, ${cats.bureau!}, 'ATL-190', 'enceinte-bluetooth', 'Enceinte nomade', 'Proposition en attente de justificatifs fournisseur.', 'pending_review', true), (${org}, ${cats.textile!}, 'ATL-191', 'gilet-polaire', 'Gilet polaire', 'Fiche en cours de rédaction.', 'draft', true)`;
      await tx`insert into products (organization_id, category_id, ref, slug, name, status, is_demo) values (${other}, ${await one(tx`insert into categories (organization_id, slug, name) values (${other}, 'divers', 'Divers') returning id`)}, 'TEM-001', 'objet-temoin', 'Objet confidentiel du client témoin', 'draft', true)`;
      for (const [t, s] of [["gourde", "bouteille thermos"], ["mug", "tasse gobelet"], ["kakemono", "roll-up enrouleur banniere"], ["tour de cou", "lanyard cordon"], ["tote bag", "sac cabas"], ["carnet", "cahier bloc-notes notebook"]]) await tx`insert into search_synonyms (organization_id, term, synonyms) values (${org}, ${t!}, ${s!})`;

      /* Commandes : historique de six mois puis commandes ouvertes */
      const bill = (rc: string) => ({ name: `Facturation ${rc} (démo)`, line1: "1 rue de la Démonstration", postalCode: "00000", city: "À renseigner" });
      const method = { name: "Livraison standard", feeCents: 1290, freeFromCents: 30000, leadMin: 2, leadMax: 4 };
      const bes = Object.fromEntries((await tx`select b.id, r.code from billing_entities b join regions r on r.id = b.region_id where b.organization_id = ${org}`).map((r) => [r.code, r.id]));
      const artwork = readFileSync(path.join(STORAGE, "demo/artworks/kakemono-forum-emploi.png")), artworkSha = createHash("sha256").update(artwork).digest("hex");
      const artworkFile = await one(tx`insert into files (organization_id, kind, storage_path, original_name, mime, size_bytes, sha256, is_demo) values (${org}, 'artwork', 'demo/artworks/kakemono-forum-emploi.png', 'Kakémono forum emploi (fictif).png', 'image/png', ${artwork.length}, ${artworkSha}, true) returning id`);
      let pendingArtwork = 0;
      const PATHS: Record<string, ItemStatus[]> = {
        delivered: ["received", "preparing", "ready", "shipped", "delivered"], shipped: ["received", "preparing", "ready", "shipped"], ready: ["received", "preparing", "ready"],
        preparing: ["received", "preparing"], in_production: ["received", "in_production"], received: ["received"], cancelled: ["received", "cancelled"],
        pending_approval: ["pending_approval"], changes_requested: ["pending_approval", "changes_requested"], rejected: ["pending_approval", "rejected"], validated: ["pending_approval", "validated"],
      };
      const order = async (who: string, ageDays: number, lines: [string, number, number, string][]) => {
        const u = users[who]!, ag = agencies[u.agency!]!, rc = u.agency!.split("-")[0]!, t0 = Date.now() - ageDays * day - rnd() * day * 0.3;
        const items = lines.map(([slug, vi, q, st]) => { const p = made[slug]!, v = p.variants[vi % p.variants.length]!; const n = Math.max(p.min, Math.ceil(q / p.mult) * p.mult); return { p, v, n, unit: unitPrice(p.tiers, n), st: st as ItemStatus }; });
        const sub = items.reduce((s, x) => s + x.unit * x.n, 0), t = orderTotals(items.map((x) => ({ unitCents: x.unit, quantity: x.n })), shippingFee(method, sub), 2000);
        const full = (x: (typeof items)[number]): ItemStatus[] => x.p.approval && !["pending_approval", "changes_requested", "rejected", "validated", "cancelled"].includes(x.st) ? ["pending_approval", "validated", ...PATHS[x.st === "preparing" ? "in_production" : x.st]!.slice(1)] : PATHS[x.st]!;
        const status = deriveOrderStatus(items.map((x) => full(x).at(-1)!));
        const [{ number }] = (await tx`select app.next_number(${org}, 'CMD') number`) as unknown as [{ number: string }];
        const id = await one(tx`insert into orders (organization_id, number, user_id, requester_name, region_id, agency_id, cost_center_id, legal_entity_id, billing_entity_id, status, mixed_policy, has_approval, ship_to, bill_to, shipping_method, internal_ref, subtotal_cents, shipping_cents, vat_bp, vat_cents, total_cents, billing_status, idempotency_key, is_demo, placed_at)
          values (${org}, ${number}, ${u.id}, ${u.name}, ${ag.region}, ${ag.id}, ${ag.cc}, ${ag.entity}, ${bes[rc]}, ${status}, 'split', ${items.some((x) => x.p.approval)}, ${tx.json({ label: ag.name, recipient: u.name, line1: "1 rue de la Démonstration", postalCode: ag.cp, city: ag.city, country: "France" })}, ${tx.json(bill(rc))}, ${tx.json(method)}, ${rnd() > 0.5 ? "DEMO-" + Math.floor(rnd() * 9000 + 1000) : null}, ${t.subtotal}, ${t.shipping}, 2000, ${t.vat}, ${t.total}, ${status === "cancelled" || status === "rejected" ? "not_billable" : "to_bill"}, ${randomUUID()}, true, ${new Date(t0)}) returning id`);
        const shipped: { id: string; n: number; at: number; done: number | null }[] = [];
        for (const [i, x] of items.entries()) {
          const steps = full(x), end = steps.at(-1)!, isShipped = ["shipped", "delivered"].includes(end);
          const comps = (x.p.kit ?? []).map((k) => ({ variantId: k.v.id, sku: k.v.sku, name: made[k.slug]!.name, label: k.v.label, quantity: k.q }));
          const it = await one(tx`insert into order_items (order_id, product_id, variant_id, product_ref, sku, name, variant_label, image_path, unit_price_cents, quantity, line_cents, supply_mode, requires_approval, components, lead_min_days, lead_max_days, quantity_shipped, status, position)
            values (${id}, ${x.p.id}, ${x.v.id}, ${x.p.ref}, ${x.v.sku}, ${x.p.name}, ${x.v.label}, ${x.v.img}, ${x.unit}, ${x.n}, ${x.unit * x.n}, ${x.p.mode}, ${x.p.approval}, ${tx.json(comps)}, ${x.p.lead[0]}, ${x.p.lead[1]}, ${isShipped ? x.n : 0}, ${end}, ${i}) returning id`);
          let at = t0, prev: string | null = null;
          for (const s of steps) { await tx`insert into order_status_history (order_id, order_item_id, from_status, to_status, actor_id, actor_label, at) values (${id}, ${it}, ${prev}, ${s}, ${prev ? admin.id : u.id}, ${prev ? admin.name : u.name}, ${new Date(Math.min(at, Date.now()))})`; prev = s; if (s === "shipped") shipped.push({ id: it, n: x.n, at, done: end === "delivered" ? at + day * 2 : null }); at += day * (0.6 + rnd() * 1.4); }
          if (x.p.approval) {
            const com = users.communication!, dec = ["changes_requested", "rejected"].includes(end) ? end : steps.includes("validated") ? "approved" : null;
            const details = { title: "Forum emploi (exemple)", message: "Rejoignez nos équipes", instructions: "Visuel fictif de démonstration." };
            // Un accord suppose un visuel ; une demande en attente sur deux attend encore celui du graphisme.
            const file = dec || pendingArtwork++ % 2 === 0 ? artworkFile : null, sha = file ? artworkSha : createHash("sha256").update(JSON.stringify(details)).digest("hex");
            const ver = await one(tx`insert into artwork_versions (order_item_id, version_no, customization, file_id, sha256, created_by, created_at) values (${it}, 1, ${tx.json(details)}, ${file}, ${sha}, ${u.id}, ${new Date(t0)}) returning id`);
            const req = await one(tx`insert into approval_requests (organization_id, order_item_id, status, current_version_id, approved_version_id, approved_sha256, decided_by, decided_at, created_at)
              values (${org}, ${it}, ${dec ?? "pending"}, ${ver}, ${dec === "approved" ? ver : null}, ${dec === "approved" ? sha : null}, ${dec ? com.id : null}, ${dec ? new Date(t0 + day) : null}, ${new Date(t0)}) returning id`);
            await tx`insert into approval_history (approval_request_id, action, actor_id, actor_label, artwork_version_id, at) values (${req}, 'submitted', ${u.id}, ${u.name}, ${ver}, ${new Date(t0)})`;
            if (dec) await tx`insert into approval_history (approval_request_id, action, actor_id, actor_label, comment, artwork_version_id, at) values (${req}, ${dec}, ${com.id}, ${com.name}, ${dec === "approved" ? null : dec === "rejected" ? "Le message ne correspond pas à la campagne en cours." : "Merci d'agrandir la zone de protection autour du logo."}, ${ver}, ${new Date(t0 + day)})`;
          }
          // Réservations réelles pour les commandes ouvertes : stock physique et réservé restent cohérents.
          if (x.p.mode === "stock" && ["received", "preparing", "ready"].includes(end)) for (const c of comps.length ? comps : [{ variantId: x.v.id, quantity: 1 }]) {
            const q = c.quantity * x.n;
            await tx`update inventory set physical = greatest(physical, reserved + ${q}), reserved = reserved + ${q} where variant_id = ${c.variantId} and warehouse_id = ${wh}`;
            await tx`insert into stock_reservations (order_item_id, variant_id, warehouse_id, quantity) values (${it}, ${c.variantId}, ${wh}, ${q})`;
            await tx`insert into inventory_movements (organization_id, variant_id, warehouse_id, type, delta_reserved, reason, order_id, actor_id, actor_label, at) values (${org}, ${c.variantId}, ${wh}, 'reserve', ${q}, ${"Commande " + number}, ${id}, ${u.id}, ${u.name}, ${new Date(t0)})`;
          }
        }
        if (shipped.length) {
          const [{ number: en }] = (await tx`select app.next_number(${org}, 'EXP') number`) as unknown as [{ number: string }], s0 = shipped[0]!;
          const sh = await one(tx`insert into shipments (organization_id, order_id, number, carrier, status, shipped_at, delivered_at, created_by) values (${org}, ${id}, ${en}, 'Transporteur à définir', ${s0.done ? "delivered" : "shipped"}, ${new Date(s0.at)}, ${s0.done ? new Date(s0.done) : null}, ${admin.id}) returning id`);
          for (const s of shipped) await tx`insert into shipment_items values (${sh}, ${s.id}, ${s.n})`;
        }
      };
      const slugs = PRODUCTS.filter((p) => !p.custom && p.slug !== "housse-ordinateur").map((p) => p.slug), people = Object.keys(users).filter((u) => users[u]!.agency);
      for (let i = 0; i < 64; i++) {
        const n = 1 + Math.floor(rnd() * 3), chosen = new Set<string>(); while (chosen.size < n) chosen.add(pick(rnd() > 0.45 ? ["carnet-a5", "stylo-recycle", "gourde-isotherme", "tote-bag", "mug-ceramique", "kit-essentiel", "t-shirt"] : slugs));
        await order(pick(people), 178 - i * 2.6, [...chosen].map((s) => [s, Math.floor(rnd() * 4), (made[s]!.min || 1) * (1 + Math.floor(rnd() * 5)), i % 23 === 7 ? "cancelled" : "delivered"]));
      }
      await order("profil4", 60, [["kakemono-roll-up", 0, 2, "delivered"]]);
      await order("collaborateur", 34, [["carnet-a5", 0, 30, "delivered"], ["stylo-recycle", 0, 100, "delivered"]]);
      await order("collaborateur", 8, [["tote-bag", 0, 50, "shipped"], ["mug-ceramique", 0, 24, "shipped"]]);
      await order("profil3", 7, [["kit-essentiel", 0, 12, "ready"]]);
      await order("profil6", 6, [["gourde-isotherme", 1, 40, "preparing"], ["tour-de-cou", 0, 50, "preparing"]]);
      await order("collaborateur2", 5, [["kakemono-grand-format", 0, 1, "changes_requested"]]);
      await order("collaborateur", 4, [["kakemono-roll-up", 0, 2, "pending_approval"], ["carnet-a5", 1, 20, "received"]]);
      await order("profil8", 3, [["kakemono-roll-up", 0, 1, "pending_approval"]]);
      await order("profil5", 3, [["kakemono-roll-up", 0, 3, "in_production"]]);
      await order("profil2", 2, [["sac-a-dos", 0, 10, "received"], ["t-shirt", 5, 20, "received"]]);
      await order("collaborateur2", 1, [["kit-premium", 0, 5, "received"]]);

      /* Besoins, approvisionnement, réglages, contenus */
      for (const [label, n, d] of [["clé usb", 9, 2], ["power bank", 6, 5], ["chargeur solaire", 4, 11], ["bonnet", 3, 1], ["stylo quatre couleurs", 2, 20]] as [string, number, number][]) {
        const g = await one(tx`insert into search_gaps (organization_id, label, normalized, occurrences, first_seen_at, last_seen_at) values (${org}, ${label}, app.norm(${label}), ${n}, now() - interval '40 days', now() - make_interval(days => ${d})) returning id`);
        for (let i = 0; i < n; i++) await tx`insert into search_events (organization_id, gap_id, term, normalized, region_id, visitor_hash, day, created_at) values (${org}, ${g}, ${label}, app.norm(${label}), ${pick(Object.values(regions))}, ${"demo-" + i}, current_date - ${d + i}::int, now() - make_interval(days => ${d + i}))`;
      }
      await tx`insert into product_requests (organization_id, kind, user_id, region_id, title, description, quantity, status) values
        (${org}, 'missing_product', ${users.collaborateur!.id}, ${regions.IDF!}, 'Batterie externe', 'Pour les équipes itinérantes, avec un marquage discret.', 80, 'new'),
        (${org}, 'missing_product', ${users.collaborateur2!.id}, ${regions.AURA!}, 'Bonnet', 'Pour les interventions en extérieur cet hiver.', 60, 'sourcing')`;
      const rep = await one(tx`insert into replenishments (organization_id, number, supplier_id, warehouse_id, status, expected_at, notes, created_by) values (${org}, app.next_number(${org}, 'APP'), ${suppliers[0]!}, ${wh}, 'ordered', current_date + 12, 'Réapprovisionnement de démonstration', ${admin.id}) returning id`);
      for (const [s, q] of [["housse-ordinateur", 100], ["lunch-box", 144]] as const) await tx`insert into replenishment_items (replenishment_id, variant_id, quantity_ordered) values (${rep}, ${made[s]!.variants[0]!.id}, ${q})`;
      await tx`insert into inventory (variant_id, warehouse_id, physical, alert_threshold) values (${made["carnet-a5"]!.variants[0]!.id}, ${wh2}, 120, 0)`;
      await organizationDefaults(tx, org);
      for (const s of ["carnet-a5", "gourde-isotherme"]) await tx`insert into favorites values (${users.collaborateur!.id}, ${made[s]!.id})`;
      await tx`insert into notifications (organization_id, user_id, type, title, body, link) select ${org}, ${users.communication!.id}, 'approval.required', 'Validation requise — ' || o.number, i.name || ' (' || i.quantity || ')', '/admin/validations/' || a.id from approval_requests a join order_items i on i.id = a.order_item_id join orders o on o.id = i.order_id where a.status = 'pending'`;
      await tx`insert into notifications (organization_id, user_id, type, title, body, link) select ${org}, ${users.collaborateur!.id}, 'order.shipped', 'Commande ' || number || ' expédiée', 'Votre commande est en route.', '/commandes/' || number from orders where user_id = ${users.collaborateur!.id} and status = 'shipped'`;
      await tx`insert into audit_logs (organization_id, actor_id, actor_label, action, entity, data) values (${org}, ${admin.id}, ${admin.name}, 'demo.seeded', 'platform', '{"note":"Jeu de démonstration chargé"}')`;
    });
    console.log("→ données de démonstration fictives chargées");
  } finally { await sql.end(); }
}
