/** Référentiel des permissions. Semé en base : les rôles restent modifiables depuis le back-office. */
export const PERMISSIONS = {
  "catalog.view": ["Consulter le catalogue", "Catalogue"],
  "catalog.manage": ["Gérer produits, catégories, variantes, tarifs et kits", "Catalogue"],
  "catalog.costs": ["Voir les prix d'achat et marges (interne Fanystyle)", "Catalogue"],
  "sustainability.review": ["Vérifier l'éligibilité RSE", "Catalogue"],
  "suppliers.manage": ["Gérer les fournisseurs (interne Fanystyle)", "Catalogue"],
  "orders.create": ["Passer commande", "Commandes"],
  "orders.view_own": ["Voir ses commandes", "Commandes"],
  "orders.view_region": ["Voir les commandes de sa région", "Commandes"],
  "orders.view_all": ["Voir toutes les commandes", "Commandes"],
  "orders.manage": ["Traiter les commandes et la production", "Commandes"],
  "artwork.prepare": ["Déposer les visuels à faire valider (interne Fanystyle)", "Commandes"],
  "approvals.review": ["Valider les supports de communication", "Commandes"],
  "shipments.manage": ["Gérer les expéditions", "Logistique"],
  "stock.view": ["Consulter les stocks", "Logistique"],
  "stock.manage": ["Gérer les stocks", "Logistique"],
  "replenishment.manage": ["Gérer les réapprovisionnements", "Logistique"],
  "requests.create": ["Soumettre une demande", "Besoins"],
  "requests.manage": ["Traiter les demandes de produits", "Besoins"],
  "searches.view": ["Suivre les recherches sans résultat", "Besoins"],
  "users.view_region": ["Voir les utilisateurs de sa région", "Utilisateurs"],
  "users.manage_region": ["Gérer les collaborateurs de sa région", "Utilisateurs"],
  "users.view": ["Voir tous les utilisateurs", "Utilisateurs"],
  "users.manage": ["Gérer les utilisateurs", "Utilisateurs"],
  "roles.manage": ["Gérer les rôles et permissions", "Utilisateurs"],
  "structure.manage": ["Gérer régions, agences, centres de coût et adresses", "Organisation"],
  "billing.view": ["Consulter la facturation", "Facturation"],
  "billing.manage": ["Préparer les regroupements de facturation", "Facturation"],
  "stats.view_region": ["Statistiques de sa région", "Pilotage"],
  "stats.view": ["Statistiques globales", "Pilotage"],
  "exports.run": ["Exporter les données autorisées", "Pilotage"],
  "content.manage": ["Modifier les contenus du site", "Plateforme"],
  "settings.manage": ["Modifier les paramètres", "Plateforme"],
  "audit.view": ["Consulter le journal d'activité", "Plateforme"],
} as const satisfies Record<string, readonly [string, string]>;
export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

/** Permissions réservées au personnel Fanystyle : jamais attribuables à un rôle client (doublé en base par app.guard_role_permission). */
export const PROVIDER_ONLY: Permission[] = ["catalog.costs", "catalog.manage", "suppliers.manage", "orders.manage", "artwork.prepare", "shipments.manage", "stock.view", "stock.manage", "replenishment.manage", "requests.manage", "roles.manage", "billing.manage", "settings.manage"];
/** Séparation des responsabilités : celui qui fabrique ne valide pas. */
export const CLIENT_ONLY: Permission[] = ["approvals.review"];
/** Ouvre l'accès au back-office. */
const BACK_OFFICE: Permission[] = ["orders.view_region", "orders.view_all", "orders.manage", "approvals.review", "catalog.manage", "users.view_region", "users.view", "stock.view", "billing.view", "stats.view", "stats.view_region", "requests.manage", "content.manage"];
export const canAccessBackOffice = (p: ReadonlySet<string>) => BACK_OFFICE.some((k) => p.has(k));

const shopper: Permission[] = ["catalog.view", "orders.create", "orders.view_own", "requests.create"];
export type RoleSeed = { key: string; name: string; side: "client" | "provider"; isAdmin?: boolean; description: string; permissions: Permission[] };
export const ROLES: RoleSeed[] = [
  { key: "collaborateur", name: "Collaborateur ATALIAN", side: "client", description: "Commande et suit ses propres demandes.", permissions: shopper },
  { key: "responsable_regional", name: "Responsable régional", side: "client", description: "Pilote les commandes et dépenses de sa région.", permissions: [...shopper, "orders.view_region", "stats.view_region", "users.view_region", "exports.run"] },
  { key: "communication", name: "Service communication", side: "client", description: "Valide les supports de communication.", permissions: [...shopper, "approvals.review", "content.manage"] },
  { key: "admin_atalian", name: "Administrateur ATALIAN", side: "client", isAdmin: true, description: "Administre les utilisateurs et consulte l'ensemble de l'activité.", permissions: [...shopper, "orders.view_all", "stats.view", "users.view", "users.manage", "structure.manage", "searches.view", "billing.view", "sustainability.review", "audit.view", "exports.run"] },
  { key: "fanystyle_admin", name: "Administrateur Fanystyle", side: "provider", isAdmin: true, description: "Administre l'ensemble de la plateforme.", permissions: ALL_PERMISSIONS.filter((p) => p !== "approvals.review") },
  { key: "fanystyle_commercial", name: "Fanystyle — Commercial", side: "provider", description: "Suit les commandes, les besoins et les tarifs.", permissions: ["catalog.view", "catalog.manage", "catalog.costs", "orders.view_all", "requests.manage", "searches.view", "stats.view", "exports.run", "suppliers.manage"] },
  { key: "fanystyle_graphisme", name: "Fanystyle — Graphisme", side: "provider", description: "Prépare les visuels et BAT.", permissions: ["catalog.view", "orders.view_all", "artwork.prepare", "requests.manage", "content.manage"] },
  { key: "fanystyle_production", name: "Fanystyle — Production", side: "provider", description: "Organise la fabrication.", permissions: ["catalog.view", "orders.view_all", "orders.manage", "stock.view"] },
  { key: "fanystyle_logistique", name: "Fanystyle — Logistique", side: "provider", description: "Gère stocks, réceptions et expéditions.", permissions: ["catalog.view", "orders.view_all", "shipments.manage", "stock.view", "stock.manage", "replenishment.manage", "suppliers.manage"] },
  { key: "fanystyle_administration", name: "Fanystyle — Administration", side: "provider", description: "Prépare la facturation.", permissions: ["catalog.view", "orders.view_all", "billing.view", "billing.manage", "stats.view", "exports.run"] },
];
