import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";
export const metadata: Metadata = { title: "Catalogue" };
export default async function Page({ params, searchParams }: PageProps<"/catalogue/[categorie]">) { return <CatalogView params={await searchParams} category={(await params).categorie} />; }
