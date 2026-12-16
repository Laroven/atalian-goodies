/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { FileText, Leaf } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Crumbs, Notice, SectionTitle } from "@/components/kit";
import { Grid } from "@/components/shop/product-card";
import { ProductView } from "@/components/shop/product-view";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { delay, longDate, uuidOr } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { requireUser } from "@/server/auth/session";
import { customRequest } from "@/server/services/cart";
import { getProduct, relatedProducts } from "@/server/services/catalog";
import { fileUrl } from "@/server/services/files";

export async function generateMetadata({ params }: PageProps<"/produits/[slug]">): Promise<Metadata> {
  const p = await getProduct(await requireUser("catalog.view"), (await params).slug);
  return { title: p?.name ?? "Produit" };
}
const Specs = ({ rows }: { rows: [string, React.ReactNode][] }) => <dl className="divide-y divide-line">{rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="grid gap-x-6 py-3 sm:grid-cols-[13rem_1fr]"><dt className="text-grey">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>;
export default async function Page({ params, searchParams }: PageProps<"/produits/[slug]">) {
  const s = await requireUser("catalog.view"), p = await getProduct(s, (await params).slug);
  if (!p) notFound();
  const from = uuidOr((await searchParams).reprise), past = from && p.approval ? await customRequest(s, from) : null;
  const related = await relatedProducts(s, p.id, p.categorySlug), docs = p.documents.filter((d) => d.fileId), bat = docs.find((d) => d.kind === "bat"), tab = "h-12 flex-none px-1 text-[.9375rem] font-semibold after:!bottom-0 after:!h-[3px] after:!bg-orange";
  return (
    <div className="wrap pt-6">
      <Crumbs items={[["Accueil", "/"], ["Catalogue", "/catalogue"], [p.category, `/catalogue/${p.categorySlug}`], [p.name]]} />
      <ProductView p={p} again={past?.productId === p.id ? past : null} header={
        <header>
          <div className="flex flex-wrap gap-2">{p.isDemo ? <Badge><Leaf className="size-3.5" />Dossier RSE fictif (démonstration)</Badge> : <Badge tone="ok"><Leaf className="size-3.5" />Dossier RSE vérifié</Badge>}{p.isNew && <Badge tone="brand">Nouveau</Badge>}{p.approval && <Badge tone="warn">Validation communication requise</Badge>}</div>
          <h1 className="mt-3 text-3xl leading-tight font-bold sm:text-[2.35rem]">{p.name}</h1><p className="mt-2 text-[1.0313rem] text-grey">{p.short}</p><p className="mt-2 text-sm text-grey">Référence {p.ref}</p>
        </header>} />
      {p.isDemo && <Notice tone="warn" className="mt-8">Article de démonstration : prix, stock, délais, matières et critères sont fictifs et non vérifiés. Visuel provisoire.</Notice>}
      <div className="mt-12 grid gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-14">
        <Tabs defaultValue="description" className="min-w-0 gap-0">
          <TabsList variant="line" className="h-12! w-full justify-start gap-7 overflow-x-auto border-b border-line p-0"><TabsTrigger value="description" className={tab}>Description</TabsTrigger><TabsTrigger value="specs" className={tab}>Caractéristiques</TabsTrigger><TabsTrigger value="livraison" className={tab}>Livraison</TabsTrigger>{docs.length > 0 && <TabsTrigger value="docs" className={tab}>Documents</TabsTrigger>}</TabsList>
          <TabsContent value="description" className="pt-5 text-[1rem] leading-relaxed"><p className="max-w-[65ch] whitespace-pre-line">{p.description || p.short}</p>
            {p.components.length > 0 && <><h2 className="mt-8 mb-3 text-lg font-bold">Dans le coffret</h2><ul className="grid gap-3 sm:grid-cols-2">{p.components.map((c) => <li key={c.slug + c.label}><Link href={`/produits/${c.slug}`} className="flex items-center gap-3.5 rounded-xl border border-line p-2.5 hover:border-night/30"><img src={mediaUrl(c.image, 160)} alt="" width={64} height={64} className="size-16 rounded-lg bg-surface object-cover" /><span className="text-[.9375rem]"><span className="font-semibold">{c.quantity > 1 && `${c.quantity} × `}{c.name}</span><span className="block text-sm text-grey">{c.label}</span></span></Link></li>)}</ul></>}
          </TabsContent>
          <TabsContent value="specs" className="pt-2 text-[.9375rem]"><Specs rows={[["Dimensions", p.dimensions], ["Matières", p.rse?.materials], ["Marquage ATALIAN", p.marking], ["Conditionnement", p.packagingUnit], ...p.characteristics.map((c) => [c.label, c.value] as [string, string])]} /></TabsContent>
          <TabsContent value="livraison" className="pt-2 text-[.9375rem]"><Specs rows={[["Préparation estimée", delay(p.leadMin, p.leadMax)], ["Transport", "Mode et délai choisis au moment de la commande"], ["Informations", p.shippingInfo]]} /></TabsContent>
          {docs.length > 0 && <TabsContent value="docs" className="pt-5"><ul className="space-y-2">{docs.map((d) => <li key={d.id}><a href={fileUrl(d.fileId!, s.userId)} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-2"><FileText className="size-4" />{d.title}</a></li>)}</ul></TabsContent>}
        </Tabs>
        <aside className="self-start rounded-2xl bg-leaf-tint p-6">
          <h2 className="flex items-center gap-2.5 text-lg font-bold text-leaf-deep"><Leaf className="size-5" />Engagement RSE</h2>
          <ul className="mt-3 flex flex-wrap gap-1.5">{p.criteria.map((c) => <li key={c} className="rounded-md bg-white px-2.5 py-1 text-sm font-medium text-leaf-deep">{c}</li>)}</ul>
          {p.rse && <dl className="mt-5 space-y-3 text-sm">{([["Matières principales", p.rse.materials], ["Part recyclée", p.rse.recycled != null ? `${p.rse.recycled} % — ${p.rse.recycledNote}` : null], ["Origine", p.rse.origin], ["Emballage", p.rse.packaging], ["Durabilité", p.rse.durability], [p.isDemo ? "Vérification simulée le" : "Dossier vérifié le", p.rse.verifiedAt && longDate(p.rse.verifiedAt)]] as [string, string | null][]).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-grey">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>}
          <div className="mt-5 border-t border-leaf-deep/15 pt-4 text-sm">{p.certifications.length ? p.certifications.map((c) => <p key={c.number}><strong>{c.name}</strong>, certificat {c.number}</p>) : <p className="text-grey">Aucune certification n&apos;est revendiquée pour cet article.</p>}{bat && <p className="mt-2">BAT validé disponible dans les documents.</p>}</div>
        </aside>
      </div>
      {related.length > 0 && <section className="mt-16"><SectionTitle title="À associer" href={`/catalogue/${p.categorySlug}`} /><Grid items={related} /></section>}
    </div>
  );
}
