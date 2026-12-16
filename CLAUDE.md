@AGENTS.md

# ATALIAN — Plateforme Goodies
Application B2B privée de commande de goodies, kits et supports de communication. Client : ATALIAN. Exploitant : Fanystyle. Interface, messages et documentation en français.

## Commandes
`npm run setup` (première fois) · `npm run dev` (http://localhost:3400) · `npm run check` (types, lint, tests) · `npm run build && npm run test:e2e` · `npm run db:reset` (recharge la démonstration ; efface la base locale)

## Règles permanentes
1. **Confidentialité.** Prix d'achat, marges, fournisseurs et réapprovisionnements ne sortent jamais vers un rôle ATALIAN : ni page, ni API, ni export, ni journal. Les droits correspondants sont dans `PROVIDER_ONLY`.
2. **Tout passe par le serveur.** Page → `requireUser(droit)`. Mutation → `action(droit, schéma Zod, service)`. Lecture → `withUser` (RLS). `withService` contourne la RLS : réservé aux services, avec contrôle du droit **et** filtre `organization_id`.
3. **Argent en centimes entiers**, TVA en points de base. Aucun flottant.
4. **Le statut d'une commande se déduit de ses lignes** (`src/domain/order-state.ts`). Ne jamais l'écrire directement.
5. **Les commandes sont des photographies** : prix, libellés et adresses sont copiés à la commande.
6. **Journaux en ajout seul** : audit, mouvements de stock, historique des statuts, versions de visuels.
7. **Honnêteté.** Aucune certification, donnée environnementale, numéro de suivi ou confirmation transporteur inventés. Les données fictives sont signalées comme telles.
8. **Démonstration interdite en production.** Aucun envoi d'e-mail réel hors production.
9. **Secrets** uniquement dans `.env.local` ou le gestionnaire de l'hébergeur. Jamais dans Git, le navigateur ou un message.
10. Une information métier modifiable va en back-office (`settings`, `content`, `entities`), pas dans le code.
11. Aucun bouton sans effet. Tout écran prévoit chargement, erreur, vide et confirmation.
12. Migrations : on ajoute un fichier dans `supabase/migrations`, on ne modifie jamais un fichier déjà appliqué.

## Accord de l'utilisateur obligatoire
Déploiement, création de compte ou de dépôt distant, service payant, connexion à des données réelles, suppression de fichiers fournis (`assets/`, `documents/`).

## Design
Tokens dans `src/app/globals.css`, règles dans `docs/DESIGN_SYSTEM.md`. Montserrat pour les titres, Inter pour le texte, icônes Lucide. Logo officiel uniquement (`public/brand/`). Pas de dégradé violet, de verre dépoli ni d'effet gratuit.

## Où trouver quoi
`src/domain` règles pures · `src/server/services` cas d'usage · `src/app` pages et actions · `src/components` interface · `supabase/migrations` base et RLS · `docs/` documentation · `docs/PLAN.md` avancement · `docs/DECISIONS_AND_ASSUMPTIONS.md` hypothèses à valider

## Terminer une tâche
`npm run check`, vérification au navigateur en 375, 820 et 1440 px, documentation concernée mise à jour, commit cohérent.
