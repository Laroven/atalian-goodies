# Architecture
Application unique Next.js : interface, règles métier et accès aux données dans un même projet, découpé en couches.

```
Navigateur
   │  pages, formulaires
src/proxy.ts            première barrière : session présente, politique de contenu (CSP)
   │
src/app                 pages (requireUser) et actions serveur (action)
   │
src/server/services     cas d'usage : commander, valider, expédier, facturer…
   │            └────── src/domain : règles pures, sans base ni réseau
src/server/db.ts        withUser (RLS)  |  withService (services contrôlés)
   │
PostgreSQL 17           contraintes, RLS, journaux en ajout seul
```
## Technologies
Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4, composants shadcn sur Base UI, Lucide, React Hook Form, Zod, Recharts, PostgreSQL 17 (pilote `postgres`), Vitest, Playwright et axe-core.

## Principes
- **Deux connexions à la base.** `app_user` subit la RLS : c'est la voie normale de lecture. `app_service` la contourne pour les opérations qui touchent plusieurs périmètres (réserver un stock, notifier) ; le droit et l'organisation y sont vérifiés dans le service.
- **Défense en couches.** Droit vérifié sur la page, dans l'action, dans le service et en base.
- **Statuts déduits.** Chaque ligne a son statut ; celui de la commande est calculé.
- **Photographie.** La commande copie prix, libellés, composition et adresses. Modifier le catalogue ne change pas le passé.
- **Concurrence.** Verrous de lignes pour le stock et la facturation, clé d'idempotence pour la commande.
- **Adaptateurs.** Stockage (`src/server/adapters/storage.ts`) et e-mail (`src/server/services/mail.ts`) sont remplaçables sans toucher aux appelants.

## Référentiels pilotés par configuration
Régions, agences, centres de coût, fournisseurs, adresses et autres listes partagent un seul moteur : `src/domain/entities.ts` décrit les champs, une seule page les affiche. Ajouter un référentiel revient à ajouter une description et une politique RLS.

## Ajouter une fonctionnalité
1. Migration et RLS. 2. Règle dans `domain` si elle est pure. 3. Service. 4. Action. 5. Page et entrée de menu dans `admin-nav.ts`. 6. Tests. 7. Documentation.

## Environnements
| | Développement | Préproduction | Production |
|---|---|---|---|
| Données | Fictives | Fictives ou anonymisées | Réelles |
| E-mails | Capturés | Capturés ou liste blanche | Envoyés |
| Double authentification des administrateurs | Facultative | Recommandée | Obligatoire, non désactivable |
| État | **En place** | À créer | À créer |
