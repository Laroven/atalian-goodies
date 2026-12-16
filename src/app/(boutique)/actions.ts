"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { EVENTS } from "@/domain/labels";
import { action } from "@/server/action";
import { changePassword, passwordSchema } from "@/server/auth/accounts";
import { requireUser } from "@/server/auth/session";
import { withUser } from "@/server/db";
import { customizationSchema, resubmit } from "@/server/services/approvals";
import { addManyToCart, addToCart, removeFromCart, reorder, setCartQuantity } from "@/server/services/cart";
import { listProducts, toggleFavorite } from "@/server/services/catalog";
import { saveUpload } from "@/server/services/files";
import { createRequest, requestSchema } from "@/server/services/needs";
import { cancelOwnOrder, checkoutSchema, placeOrder } from "@/server/services/orders";
import { logEmptySearch } from "@/server/services/search-log";

const id = z.uuid(), file = z.instanceof(File).nullable(), qty = z.number().int().min(1).max(100000);

/** Recherche SOUMISE : c'est le seul endroit où une recherche sans résultat est enregistrée. */
export async function submitSearch(form: FormData) {
  const s = await requireUser("catalog.view"), q = String(form.get("q") ?? "").trim().slice(0, 80);
  if (!q) redirect("/catalogue");
  if (!(await listProducts(s, { q, limit: 1 })).total) await logEmptySearch(s, q);
  redirect(`/catalogue?q=${encodeURIComponent(q)}`);
}
export const favoriteAction = action("catalog.view", id, (s, v) => toggleFavorite(s, v));
export const addToCartAction = action("orders.create", z.object({ variantId: id, quantity: qty }), (s, i) => addToCart(s, i));
export const addManyToCartAction = action("orders.create", z.object({ lines: z.array(z.object({ variantId: id, quantity: qty })).min(1, "Indiquez au moins une quantité.").max(30) }), (s, i) => addManyToCart(s, i.lines));
export const addCustomToCartAction = action("orders.create", z.object({ variantId: id, quantity: qty, customization: customizationSchema, file }), async (s, i) =>
  addToCart(s, { ...i, artworkFileId: i.file?.size ? await saveUpload(s, i.file, "artwork") : null }));
export const cartQuantityAction = action("orders.create", z.object({ id, quantity: qty }), (s, i) => setCartQuantity(s, i.id, i.quantity));
export const cartRemoveAction = action("orders.create", id, (s, v) => removeFromCart(s, v));
export const reorderAction = action("orders.create", z.string().max(40), (s, v) => reorder(s, v));
export const placeOrderAction = action("orders.create", checkoutSchema, (s, i) => placeOrder(s, i));
export const cancelOrderAction = action("orders.create", z.object({ number: z.string().max(40), reason: z.string().trim().min(3, "Indiquez le motif.").max(300) }), (s, i) => cancelOwnOrder(s, i.number, i.reason));
export const resubmitAction = action("orders.create", z.object({ itemId: id, customization: customizationSchema, file, keepFileId: id.nullable() }), async (s, i) =>
  resubmit(s, i.itemId, i.customization, i.file?.size ? await saveUpload(s, i.file, "artwork") : i.keepFileId));
export const requestAction = action("requests.create", z.object({ data: requestSchema, file }), async (s, i) => createRequest(s, i.data, i.file?.size ? await saveUpload(s, i.file, "request") : null));
export const markReadAction = action(null, z.union([id, z.literal("all")]), (s, v) => withUser(s, async (tx) => void (await tx`update notifications set read_at = now() where read_at is null ${v === "all" ? tx`` : tx`and id = ${v}`}`)));
export const preferencesAction = action(null, z.array(z.object({ type: z.enum(Object.keys(EVENTS) as [string, ...string[]]), inApp: z.boolean(), email: z.boolean() })).max(30), (s, prefs) =>
  withUser(s, async (tx) => { for (const p of prefs) await tx`insert into notification_preferences values (${s.userId}, ${p.type}, ${p.inApp}, ${p.email}) on conflict (user_id, type) do update set in_app = excluded.in_app, email = excluded.email`; }));
export const passwordAction = action(null, z.object({ current: z.string().min(1, "Saisissez votre mot de passe actuel."), next: passwordSchema, confirm: z.string() }).refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Les deux mots de passe sont différents." }), (s, i) => changePassword(s, i.current, i.next));
