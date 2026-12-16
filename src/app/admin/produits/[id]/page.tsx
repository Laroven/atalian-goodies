/* eslint-disable @next/next/no-img-element -- visuels servis par une route privée */
import { Archive, BadgeCheck, Copy, ExternalLink, FileText, ImagePlus, Send, Trash2, Undo2, Upload } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, FormDialog } from "@/components/admin/form-dialog";
import { KitEditor } from "@/components/admin/lines-editor";
import { ProductForm } from "@/components/admin/product-form";
import { RseForm } from "@/components/admin/rse-form";
import { Badge, Crumbs, FromMap, Notice, PageHeader } from "@/components/kit";
import { Panel } from "@/components/order/parts";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DOCUMENT_KIND, PRODUCT_STATUS } from "@/domain/labels";
import { longDate, uuidOr } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { requireUser } from "@/server/auth/session";
import { withUser } from "@/server/db";
import { fileUrl } from "@/server/services/files";
import { getAdminProduct, variantOptions } from "@/server/services/products";
import { listCategoryOptions, listSuppliers } from "@/server/services/reference";
import { certificationAction, documentAction, duplicateAction, imageAction, productStatusAction, removeImageAction } from "../../actions";
export const metadata: Metadata = { title: "Fiche produit" };
export default async function Page({ params }: PageProps<"/admin/produits/[id]">) {
  const s = await requireUser(["catalog.manage", "sustainability.review"]), raw = (await params).id, isNew = raw === "nouveau", manage = s.permissions.has("catalog.manage"), costs = s.permissions.has("catalog.costs");
  const p = isNew ? null : uuidOr(raw) ? await getAdminProduct(s, raw) : null;
  if ((!isNew && !p) || (isNew && !manage)) notFound();
  const [categories, suppliers] = await Promise.all([listCategoryOptions(s), costs ? listSuppliers(s) : []]);
  if (!p) return <><Crumbs items={[["Produits", "/admin/produits"], ["Nouveau produit"]]} /><PageHeader title="Nouveau produit" intro="Le produit est créé en brouillon. Complétez ensuite ses images et son dossier RSE." /><ProductForm p={null} categories={categories} suppliers={suppliers} costs={costs} /></>;
  const [criteria, options] = await Promise.all([withUser(s, (tx) => tx<{ id: string; label: string; description: string | null }[]>`select id, label, description from sustainability_criteria where organization_id = ${s.orgId} and is_active order by label`), p.isKit ? variantOptions(s) : []]);
  const review = s.permissions.has("sustainability.review"), certs = p.documents.filter((d) => d.kind === "certificate" && d.fileId), tab = "h-11 flex-none px-1 font-semibold after:!bottom-0 after:!h-[3px] after:!bg-orange";
  const status = (to: string, label: string, icon: React.ReactNode, o: { confirm?: { title: string; text: string }; variant?: "outline" | "success" | "destructive"; done?: string } = {}) => <ActionButton key={to} label={label} icon={icon} size="default" variant={o.variant} input={{ id: p.id, to, note: "" }} action={productStatusAction} confirm={o.confirm} success={o.done ?? "Statut mis à jour."} />;
  return (
    <><Crumbs items={[["Produits", "/admin/produits"], [p.name]]} />
      <PageHeader title={p.name} intro={<>Référence {p.ref} <span className="ml-2 inline-flex gap-2"><FromMap map={PRODUCT_STATUS} value={p.status} />{p.isDemo && <Badge>Démonstration</Badge>}</span></>}>
        {p.status === "approved" && p.visible && <Link href={`/produits/${p.slug}`} target="_blank" className={buttonVariants({ variant: "outline" })}><ExternalLink />Voir la fiche</Link>}
        {manage && <ActionButton label="Dupliquer" icon={<Copy />} size="default" input={p.id} action={duplicateAction} go="/admin/produits" success="Copie créée en brouillon." />}
        {manage && p.status === "draft" && status("pending_review", "Soumettre à vérification", <Send />)}
        {review && p.status === "pending_review" && <>{status("approved", "Valider et publier", <BadgeCheck />, { variant: "success", done: "Produit validé.", confirm: { title: "Valider ce produit ?", text: "Vous attestez avoir contrôlé les justificatifs du dossier RSE. Le produit devient visible au catalogue." } })}<FormDialog label="Refuser" variant="destructive" size="default" title="Refuser ce produit" fields={[{ name: "note", label: "Motif", type: "long" }]} hidden={{ id: p.id, to: "rejected" }} action={productStatusAction} submit="Refuser" success="Produit refusé." /></>}
        {manage && ["rejected", "archived"].includes(p.status) && status("draft", "Repasser en brouillon", <Undo2 />)}
        {manage && p.status !== "archived" && status("archived", "Archiver", <Archive />, { confirm: { title: "Archiver ce produit ?", text: "Il disparaît du catalogue. Les commandes passées sont conservées et vous pourrez le restaurer." }, done: "Produit archivé." })}
      </PageHeader>
      {p.status === "rejected" && p.rse?.note && <Notice tone="bad" className="mb-6">Motif du refus : {p.rse.note}</Notice>}
      <Tabs defaultValue={manage ? "fiche" : "rse"} className="gap-0"><TabsList variant="line" className="mb-6 h-11! w-full justify-start gap-7 overflow-x-auto border-b border-line p-0">{manage && <TabsTrigger value="fiche" className={tab}>Fiche</TabsTrigger>}{manage && p.isKit && <TabsTrigger value="kit" className={tab}>Composition</TabsTrigger>}<TabsTrigger value="medias" className={tab}>Images et documents</TabsTrigger><TabsTrigger value="rse" className={tab}>Dossier RSE</TabsTrigger></TabsList>
        {manage && <TabsContent value="fiche"><ProductForm key={p.status} p={p} categories={categories} suppliers={suppliers} costs={costs} /></TabsContent>}
        {manage && p.isKit && <TabsContent value="kit"><Panel title="Composition du kit" className="max-w-3xl"><p className="mb-4 text-sm text-grey">La disponibilité du kit dépend du stock de chaque article. La commande d&apos;un kit réserve chacun de ses composants.</p><KitEditor productId={p.id} items={p.kitItems.map((k) => ({ variantId: k.variantId, quantity: k.quantity }))} options={options} /></Panel></TabsContent>}
        <TabsContent value="medias"><div className="grid items-start gap-6 xl:grid-cols-2">
          <Panel title="Images" action={manage && <FormDialog label="Ajouter" icon={<ImagePlus />} title="Ajouter une image" fields={[{ name: "file", label: "Image", type: "file", hint: "PNG, JPG ou WebP, carrée de préférence, 20 Mo maximum." }, { name: "alt", label: "Description de l'image", hint: "Lue par les lecteurs d'écran." }, { name: "color", label: "Couleur associée", type: "select", optional: true, options: [...new Set(p.variants.map((v) => v.color).filter((c): c is string => !!c))].map((c) => [c, c]) }]} hidden={{ productId: p.id }} action={imageAction} submit="Ajouter" success="Image ajoutée." />}>{p.images.length ? <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">{p.images.map((i) => <li key={i.id}><img src={mediaUrl(i.path, 480)} alt={i.alt} width={240} height={240} className="aspect-square w-full rounded-lg bg-surface object-cover" /><div className="mt-2 flex items-start justify-between gap-2 text-sm"><span className="text-grey">{i.color ?? "Toutes couleurs"}</span>{manage && <ActionButton label="Retirer" icon={<Trash2 />} variant="ghost" input={{ productId: p.id, imageId: i.id }} action={removeImageAction} confirm={{ title: "Retirer cette image ?", text: "Elle ne sera plus affichée sur la fiche." }} />}</div></li>)}</ul> : <p className="text-grey">Aucune image.</p>}</Panel>
          <Panel title="Documents" action={manage && <FormDialog label="Ajouter" icon={<Upload />} title="Ajouter un document" fields={[{ name: "file", label: "Fichier", type: "file", hint: "PDF ou image, 20 Mo maximum." }, { name: "kind", label: "Type", type: "select", half: true, options: Object.entries(DOCUMENT_KIND) }, { name: "title", label: "Titre", half: true }, { name: "clientVisible", label: "Visible par les utilisateurs ATALIAN", type: "check" }]} values={{ clientVisible: true }} hidden={{ productId: p.id }} action={documentAction} submit="Ajouter" success="Document ajouté." />}>{p.documents.length ? <ul className="divide-y divide-line">{p.documents.map((d) => <li key={d.id} className="flex items-center gap-3 py-3"><FileText className="size-5 text-orange-deep" /><span className="flex-1">{d.fileId ? <a href={fileUrl(d.fileId, s.userId)} target="_blank" rel="noreferrer" className="font-medium hover:text-orange-deep">{d.title}</a> : <span className="font-medium">{d.title}</span>}<span className="block text-sm text-grey">{DOCUMENT_KIND[d.kind]}{!d.fileId && ", fichier à déposer"}</span></span><Badge tone={d.clientVisible ? "info" : "mute"}>{d.clientVisible ? "Partagé" : "Interne"}</Badge></li>)}</ul> : <p className="text-grey">Aucun document. Déposez ici la fiche technique, les justificatifs RSE et le BAT validé.</p>}</Panel></div></TabsContent>
        <TabsContent value="rse"><div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]"><Panel title="Dossier RSE" action={<span className="text-sm text-grey">{p.rse?.verifiedAt ? `${p.isDemo ? "Vérification simulée" : "Vérifié"} le ${longDate(p.rse.verifiedAt)}` : "Non vérifié"}</span>}><RseForm key={p.status} p={p} criteria={[...criteria]} /></Panel>
          <Panel title="Certifications" action={<FormDialog label="Ajouter" title="Ajouter une certification" description="Une certification n'est affichée qu'avec son numéro et le certificat déposé." notice={certs.length ? undefined : "Déposez d'abord le certificat dans « Images et documents », type « Certificat »."} fields={[{ name: "name", label: "Nom", half: true }, { name: "number", label: "Numéro de certificat", half: true }, { name: "issuer", label: "Organisme", half: true, optional: true }, { name: "validUntil", label: "Valable jusqu'au", type: "date", half: true, optional: true }, { name: "documentId", label: "Certificat", type: "select", options: certs.map((c) => [c.id, c.title]) }]} hidden={{ productId: p.id }} action={certificationAction} submit="Ajouter" success="Certification ajoutée." />}>{p.certifications.length ? <ul className="space-y-3">{p.certifications.map((c) => <li key={c.id}><strong className="font-semibold">{c.name}</strong><span className="block text-sm text-grey">N° {c.number}{c.validUntil && `, jusqu'au ${longDate(c.validUntil)}`}</span></li>)}</ul> : <p className="text-grey">Aucune certification revendiquée.</p>}</Panel></div></TabsContent>
      </Tabs></>
  );
}
