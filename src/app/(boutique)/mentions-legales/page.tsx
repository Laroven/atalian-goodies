import type { Metadata } from "next";
import { Legal } from "@/components/shop/legal";
export const metadata: Metadata = { title: "Mentions légales" };
export default function Page() { return <Legal block="legal.notice" title="Mentions légales" todo={["Éditeur : dénomination, forme, capital, siège, immatriculation", "Directeur de la publication", "Hébergeur : nom, adresse, contact", "Propriété intellectuelle : marque et logo ATALIAN", "Conditions d'utilisation et conditions de commande applicables"]} />; }
