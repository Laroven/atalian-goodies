import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";
export const metadata: Metadata = { title: "Catalogue" };
export default async function Page({ searchParams }: PageProps<"/catalogue">) { return <CatalogView params={await searchParams} />; }
