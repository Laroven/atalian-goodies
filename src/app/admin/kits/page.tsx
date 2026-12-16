/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FormDialog } from "@/components/admin/form-dialog";
import { Empty, FromMap, PageHeader } from "@/components/kit";
import { buttonVariants } from "@/components/ui/button";
import { PRODUCT_STATUS } from "@/domain/labels";
import { formatCents } from "@/domain/money";
import { plural } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { requireUser } from "@/server/auth/session";
import { getAdminProduct, listAdminProducts, variantOptions } from "@/server/services/products";
import { createKitAction } from "../actions";
export const metadata: Metadata = { title: "Kits" };
export default async function Page() {
  const s = await requireUser("catalog.manage"), [list, options] = await Promise.all([listAdminProducts(s, { kit: true }), variantOptions(s)]), kits = await Promise.all(list.map(async (k) => ({ ...k, items: (await getAdminProduct(s, k.id))!.kitItems }))), label = new Map(options.map((o) => [o.id, o.label]));
  return <><PageHeader title="Kits" intro="Un kit se commande comme un produit, mais réserve le stock de chacun de ses articles."><FormDialog label="Nouveau kit" icon={<Plus />} variant="default" size="default" title="Nouveau kit" fields={[{ name: "name", label: "Nom" }, { name: "ref", label: "Référence", half: true }, { name: "price", label: "Prix unitaire HT (€)", type: "euros", half: true }]} action={createKitAction} go="/admin/produits" submit="Créer" success="Kit créé en brouillon." /></PageHeader>
    {!kits.length && <Empty icon={Plus} title="Aucun kit">Créez un premier kit de bienvenue.</Empty>}
    <div className="grid gap-5 xl:grid-cols-2">{kits.map((k) => <article key={k.id} className="panel grid gap-5 p-5 sm:grid-cols-[9rem_1fr]"><img src={mediaUrl(k.image, 480)} alt="" width={144} height={144} className="aspect-square w-full rounded-lg bg-surface object-cover" /><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">{k.name}</h2><FromMap map={PRODUCT_STATUS} value={k.status} /></div><p className="tnum mt-1 text-sm text-grey">{k.ref}, dès {k.fromCents == null ? "—" : formatCents(k.fromCents)} HT, {plural(k.available, "kit assemblable", "kits assemblables")}</p><ul className="mt-3 space-y-1 text-sm">{k.items.map((i) => <li key={i.variantId} className="flex justify-between gap-4"><span>{i.quantity} × {label.get(i.variantId) ?? "Article désactivé"}</span><span className="tnum whitespace-nowrap text-grey">{i.available} en stock</span></li>)}</ul><Link href={`/admin/produits/${k.id}`} className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>Modifier</Link></div></article>)}</div></>;
}
