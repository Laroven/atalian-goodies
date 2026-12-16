"use server";
import { z } from "zod";
import { DomainError } from "@/domain/errors";
import { EVENTS } from "@/domain/labels";
import { parseEuros } from "@/domain/money";
import { ALL_STATUSES, type ItemStatus } from "@/domain/order-state";
import { ALL_PERMISSIONS, type Permission } from "@/domain/permissions";
import { SETTINGS, type SettingKey } from "@/domain/settings";
import { action } from "@/server/action";
import type { Session } from "@/server/auth/accounts";
import { withUser } from "@/server/db";
import { decide, decisionSchema, prepareArtwork } from "@/server/services/approvals";
import { attachInvoice, batchSchema, createBatches, invoiceSchema, setBatchStatus } from "@/server/services/billing";
import { deleteEntity, saveEntity } from "@/server/services/entities";
import { saveUpload } from "@/server/services/files";
import { draftFromRequest, setGapStatus, updateRequest } from "@/server/services/needs";
import { advanceOrder, setItemStatus } from "@/server/services/orders";
import * as P from "@/server/services/products";
import { saveContent, saveRules, saveSetting } from "@/server/services/settings";
import { createShipment, markDelivered, shipSchema } from "@/server/services/shipments";
import * as S from "@/server/services/stock";
import { saveUser, setRolePermissions, setUserState, userSchema } from "@/server/services/users";

const id = z.uuid(), file = z.instanceof(File, { message: "Choisissez un fichier." }), note = z.string().trim().max(1500).default("");
const CATALOG: Permission = "catalog.manage", RSE: Permission[] = ["catalog.manage", "sustainability.review"];

/* Commandes, validations, livraisons */
export const itemStatusAction = action("orders.manage", z.object({ itemId: id, to: z.enum(ALL_STATUSES as [ItemStatus, ...ItemStatus[]]), comment: note }), (s, i) => setItemStatus(s, i.itemId, i.to, i.comment));
export const advanceOrderAction = action("orders.manage", z.object({ number: z.string().max(40), to: z.enum(ALL_STATUSES as [ItemStatus, ...ItemStatus[]]) }), (s, i) => advanceOrder(s, i.number, i.to));
export const decideAction = action("approvals.review", decisionSchema, (s, i) => decide(s, i));
export const shipAction = action("shipments.manage", shipSchema, (s, i) => createShipment(s, i));
export const deliveredAction = action("shipments.manage", id, (s, v) => markDelivered(s, v));

/* Facturation */
export const createBatchesAction = action("billing.manage", batchSchema, (s, i) => createBatches(s, i));
export const batchStatusAction = action("billing.manage", z.object({ id, to: z.enum(["validated", "exported", "cancelled"]) }), (s, i) => setBatchStatus(s, i.id, i.to));
export const invoiceAction = action("billing.manage", invoiceSchema.extend({ file: file.nullable() }), async (s, i) => attachInvoice(s, i, i.file ? await saveUpload(s, i.file, "invoice") : null));

/* Catalogue */
export const saveProductAction = action(CATALOG, P.productSchema, (s, i) => P.saveProduct(s, i));
export const rseAction = action(RSE, P.rseSchema, (s, i) => P.saveRse(s, i));
export const productStatusAction = action(RSE, z.object({ id, to: z.enum(["draft", "pending_review", "approved", "rejected", "archived"]), note }), (s, i) => P.setProductStatus(s, i.id, i.to, i.note));
export const duplicateAction = action(CATALOG, id, (s, v) => P.duplicateProduct(s, v));
export const imageAction = action(CATALOG, z.object({ productId: id, color: z.string().trim().max(40), alt: z.string().trim().min(3, "Décrivez l'image.").max(160), file }), async (s, i) => P.addProductImage(s, i.productId, await saveUpload(s, i.file, "product_image"), i.color, i.alt));
export const removeImageAction = action(CATALOG, z.object({ productId: id, imageId: id }), (s, i) => P.removeProductImage(s, i.productId, i.imageId));
export const documentAction = action(CATALOG, z.object({ productId: id, kind: z.enum(["technical", "rse_evidence", "bat", "certificate"], "Choisissez un type."), title: z.string().trim().min(3, "Titre attendu.").max(120), clientVisible: z.boolean(), file }), async (s, i) => P.addProductDocument(s, i.productId, await saveUpload(s, i.file, "product_document"), i.kind, i.title, i.clientVisible));
export const certificationAction = action(RSE, P.certificationSchema, (s, i) => P.addCertification(s, i));
export const kitAction = action(CATALOG, z.object({ productId: id, items: z.array(z.object({ variantId: id, quantity: z.number().int().min(1).max(999) })).max(40) }), (s, i) => P.saveKit(s, i.productId, i.items));
export const createKitAction = action(CATALOG, z.object({ name: z.string().trim().min(3, "Nom attendu.").max(140), ref: z.string().trim().min(2, "Référence attendue.").max(40), price: z.string() }), (s, i) => {
  const cents = parseEuros(i.price);
  if (cents === null) throw new DomainError("Prix invalide (ex. 12,50).");
  return P.createKit(s, { name: i.name, ref: i.ref, cents });
});
export const importAction = action(CATALOG, z.object({ file, commit: z.boolean() }), async (s, i) => {
  if (i.file.size > 2 * 1024 * 1024) throw new DomainError("Fichier trop volumineux (2 Mo maximum).");
  return P.importCatalog(s, await i.file.text(), i.commit);
});
export const variantAction = action(CATALOG, P.variantSchema, (s, i) => P.saveVariant(s, i));
export const tiersAction = action(CATALOG, P.tiersSchema, (s, i) => P.saveTiers(s, i));

/* Stocks */
export const movementAction = action("stock.manage", S.movementSchema, (s, i) => S.recordMovement(s, i));
export const thresholdAction = action("stock.manage", z.object({ variantId: id, warehouseId: id, threshold: z.coerce.number("Nombre attendu.").int().min(0) }), (s, i) => S.setThreshold(s, i));
export const replenishAction = action("replenishment.manage", S.replenishmentSchema, (s, i) => S.createReplenishment(s, i));
export const receiveAction = action("replenishment.manage", z.object({ id, receipts: z.array(z.object({ itemId: id, quantity: z.number().int().min(0) })) }), (s, i) => S.receiveReplenishment(s, i.id, i.receipts));
export const cancelReplenishmentAction = action("replenishment.manage", id, (s, v) => S.cancelReplenishment(s, v));

/* Besoins */
export const requestStatusAction = action("requests.manage", z.object({ id, status: z.string(), answer: note }), (s, i) => updateRequest(s, i.id, i.status, i.answer));
export const draftAction = action(CATALOG, id, (s, v) => draftFromRequest(s, v));
export const gapAction = action("searches.view", z.object({ id, status: z.enum(["new", "in_progress", "resolved", "ignored"]) }), (s, i) => setGapStatus(s, i.id, i.status));

/* Organisation et plateforme */
export const userAction = action(["users.manage", "users.manage_region"], userSchema, (s, i) => saveUser(s, i));
/** Visuel composé ou corrigé par le graphisme : nouvelle version, soumise à la communication. */
export const artworkAction = action("artwork.prepare", z.object({ itemId: id, file, note }), async (s, i) => prepareArtwork(s, i.itemId, await saveUpload(s, i.file, "artwork"), i.note));
export const userStateAction = action(["users.manage", "users.manage_region"], z.object({ id, to: z.enum(["disable", "enable", "reinvite", "reset_mfa"]) }), (s, i) => setUserState(s, i.id, i.to));
export const roleAction = action("roles.manage", z.object({ roleId: id, permissions: z.array(z.enum(ALL_PERMISSIONS as [Permission, ...Permission[]])) }), (s, i) => setRolePermissions(s, i.roleId, i.permissions));
/* Le droit exact dépend du référentiel : il est contrôlé dans le service, puis par la RLS. */
export const entityAction = action(null, z.looseObject({ entity: z.string(), id: id.nullable() }), (s, { entity, id: row, ...values }) => saveEntity(s, entity, row, values));
export const deleteEntityAction = action(null, z.object({ entity: z.string(), id }), (s, i) => deleteEntity(s, i.entity, i.id));
export const contentAction = action("content.manage", z.object({ key: z.string(), data: z.record(z.string(), z.string().max(20000)), files: z.record(z.string(), file.nullable()) }), async (s, i) => {
  const data = { ...i.data };
  for (const [k, f] of Object.entries(i.files)) if (f?.size) data[k] = await uploadPath(s, f);
  await saveContent(s, i.key, data);
});
async function uploadPath(s: Session, f: File) {
  const fid = await saveUpload(s, f, "product_image");
  return (await withUser(s, (tx) => tx<{ p: string }[]>`select storage_path p from files where id = ${fid}`))[0]!.p;
}
export const settingAction = action("settings.manage", z.object({ key: z.enum(Object.keys(SETTINGS) as [SettingKey, ...SettingKey[]]), value: z.record(z.string(), z.unknown()) }), (s, i) => saveSetting(s, i.key, i.value));
export const rulesAction = action("settings.manage", z.array(z.object({ event: z.enum(Object.keys(EVENTS) as [string, ...string[]]), role: z.string().max(60) })).max(200), (s, v) => saveRules(s, v));
