import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Crumbs, PageHeader } from "@/components/kit";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { requireUser } from "@/server/auth/session";
import { getCart } from "@/server/services/cart";
import { checkoutOptions } from "@/server/services/orders";
export const metadata: Metadata = { title: "Finaliser la commande" };
export default async function Page() {
  const s = await requireUser("orders.create"), c = await getCart(s);
  if (!c.ready) redirect("/panier");
  const o = await checkoutOptions(s), need = c.lines.filter((l) => l.approval).length;
  return (
    <div className="wrap pt-6"><Crumbs items={[["Accueil", "/"], ["Panier", "/panier"], ["Finaliser"]]} /><PageHeader title="Finaliser la commande" />
      <CheckoutForm {...o} methods={c.methods} vatBp={c.vatBp} showTtc={c.showTtc} me={{ name: s.name, agencyId: s.agencyId, costCenterId: s.costCenterId }} lines={c.lines.map((l) => ({ id: l.id, name: l.name, label: l.variantLabel, quantity: l.quantity, unitCents: l.unitCents, lineCents: l.lineCents }))}
        approvalNotice={!need ? null : need < c.lines.length && c.mixedPolicy === "split" ? "Les supports soumis à validation suivront après l'accord du service communication." : "La production démarrera après l'accord du service communication."} /></div>
  );
}
