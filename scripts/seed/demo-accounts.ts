/** Comptes de démonstration — fictifs, créés uniquement hors production. Documentés dans docs/TESTING.md. */
export const DEMO_PASSWORD = "Demo-Atalian-2026";
export const DEMO_ACCOUNTS = [
  { username: "collaborateur", name: "Camille Démo", job: "Assistante d'agence", role: "collaborateur", region: "IDF", agency: "IDF-01" },
  { username: "collaborateur2", name: "Sacha Exemple", job: "Chargé de recrutement", role: "collaborateur", region: "AURA", agency: "AURA-01" },
  { username: "regional", name: "Dominique Exemple", job: "Direction régionale", role: "responsable_regional", region: "IDF", agency: "IDF-01" },
  { username: "communication", name: "Alix Démo", job: "Service communication", role: "communication", region: "SIEGE", agency: "SIEGE-01" },
  { username: "admin.atalian", name: "Charlie Exemple", job: "Administration plateforme", role: "admin_atalian", region: "SIEGE", agency: "SIEGE-01" },
  { username: "admin.fanystyle", name: "Admin Fanystyle (démo)", job: "Administration", role: "fanystyle_admin" },
  { username: "commercial.fanystyle", name: "Commercial Fanystyle (démo)", job: "Service commercial", role: "fanystyle_commercial" },
  { username: "graphisme.fanystyle", name: "Graphisme Fanystyle (démo)", job: "Studio graphique", role: "fanystyle_graphisme" },
  { username: "production.fanystyle", name: "Production Fanystyle (démo)", job: "Atelier", role: "fanystyle_production" },
  { username: "logistique.fanystyle", name: "Logistique Fanystyle (démo)", job: "Logistique", role: "fanystyle_logistique" },
  { username: "facturation.fanystyle", name: "Facturation Fanystyle (démo)", job: "Administration", role: "fanystyle_administration" },
] as const;
