import type { Metadata } from "next";
import { Legal } from "@/components/shop/legal";
export const metadata: Metadata = { title: "Confidentialité" };
export default function Page() { return <Legal block="legal.privacy" title="Confidentialité" todo={["Responsable de traitement et rôle de Fanystyle (sous-traitant ou coresponsable)", "Finalités : gestion des comptes, commandes, livraisons, facturation, statistiques", "Catégories de données et durées de conservation", "Destinataires et hébergeur", "Droits des personnes et contact du délégué à la protection des données", "Cookies : un seul cookie de session, strictement nécessaire"]} />; }
