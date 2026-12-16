import type { Permission } from "./permissions";
/** Modules du back-office. Le menu masque ce qui n'est pas autorisé ; chaque page revérifie ensuite le droit côté serveur. */
export type Module = { href: string; label: string; icon: string; any: Permission[]; match?: string[] };
export const MODULES: { group: string; items: Module[] }[] = [
  { group: "Pilotage", items: [
    { href: "/admin", label: "Tableau de bord", icon: "gauge", any: [] },
    { href: "/admin/statistiques", label: "Statistiques", icon: "chart", any: ["stats.view", "stats.view_region"] } ] },
  { group: "Commandes", items: [
    { href: "/admin/commandes", label: "Commandes", icon: "orders", any: ["orders.view_region", "orders.view_all", "orders.manage"] },
    { href: "/admin/validations", label: "Validations", icon: "check", any: ["approvals.review", "orders.view_all"] },
    { href: "/admin/livraisons", label: "Livraisons", icon: "truck", any: ["shipments.manage", "orders.view_all"] },
    { href: "/admin/facturation", label: "Facturation", icon: "receipt", any: ["billing.view"] } ] },
  { group: "Catalogue", items: [
    { href: "/admin/produits", label: "Produits", icon: "box", any: ["catalog.manage", "sustainability.review"] },
    { href: "/admin/categories", label: "Catégories", icon: "folder", any: ["catalog.manage"] },
    { href: "/admin/variantes", label: "Variantes", icon: "swatch", any: ["catalog.manage"] },
    { href: "/admin/tarifs", label: "Tarifs", icon: "euro", any: ["catalog.manage"] },
    { href: "/admin/kits", label: "Kits", icon: "gift", any: ["catalog.manage"] },
    { href: "/admin/criteres-rse", label: "Critères RSE", icon: "leaf", any: ["sustainability.review"] } ] },
  { group: "Stock", items: [
    { href: "/admin/stocks", label: "Stocks", icon: "warehouse", any: ["stock.view"] },
    { href: "/admin/reapprovisionnements", label: "Réapprovisionnements", icon: "refill", any: ["replenishment.manage"] },
    { href: "/admin/fournisseurs", label: "Fournisseurs", icon: "factory", any: ["suppliers.manage"] } ] },
  { group: "Besoins", items: [
    { href: "/admin/demandes", label: "Demandes de produits", icon: "inbox", any: ["requests.manage"] },
    { href: "/admin/recherches", label: "Recherches sans résultat", icon: "searchx", any: ["searches.view"] } ] },
  { group: "Organisation", items: [
    { href: "/admin/utilisateurs", label: "Utilisateurs", icon: "users", any: ["users.view", "users.view_region"] },
    { href: "/admin/roles", label: "Rôles et permissions", icon: "shield", any: ["roles.manage", "users.manage"] },
    { href: "/admin/regions", label: "Régions", icon: "map", any: ["structure.manage"] },
    { href: "/admin/agences", label: "Agences", icon: "building", any: ["structure.manage"] },
    { href: "/admin/centres-de-cout", label: "Centres de coût", icon: "tag", any: ["structure.manage"] },
    { href: "/admin/adresses", label: "Adresses de livraison", icon: "pin", any: ["structure.manage"] },
    { href: "/admin/entites-juridiques", label: "Entités juridiques", icon: "landmark", any: ["structure.manage"] } ] },
  { group: "Plateforme", items: [
    { href: "/admin/notifications", label: "Notifications", icon: "bell", any: ["settings.manage"] },
    { href: "/admin/contenus", label: "Contenus du site", icon: "text", any: ["content.manage"] },
    { href: "/admin/parametres", label: "Paramètres", icon: "settings", any: ["settings.manage"], match: ["/admin/modes-de-livraison", "/admin/entites-de-facturation", "/admin/entrepots", "/admin/synonymes"] },
    { href: "/admin/journal", label: "Journal d'activité", icon: "history", any: ["audit.view"] } ] },
];
export const visibleModules = (p: ReadonlySet<string>) => MODULES.map((g) => ({ ...g, items: g.items.filter((m) => !m.any.length || m.any.some((k) => p.has(k))) })).filter((g) => g.items.length);
