# ATALIAN — Plateforme Goodies
Plateforme privée de commande de goodies, kits de bienvenue et supports de communication pour les équipes ATALIAN, opérée par Fanystyle.

## Démarrer en local
Prérequis : Node.js 24 ou plus récent, PostgreSQL 17 (`brew install postgresql@17`).
```bash
npm install
```
```bash
npm run setup
```
```bash
npm run dev
```
Ouvrir http://localhost:3400. Comptes de démonstration : [docs/TESTING.md](docs/TESTING.md).

`setup` crée `.env.local` avec des secrets aléatoires, une instance PostgreSQL isolée dans `.data/` et des données fictives. Rien n'est envoyé à l'extérieur.

## Documentation
| Pour | Lire |
|---|---|
| Découvrir le projet | [Présentation](docs/CLIENT_PRESENTATION.md), [Cahier des charges](docs/CAHIER_DES_CHARGES.md) |
| Utiliser | [Guide utilisateur](docs/USER_GUIDE.md), [Guide ATALIAN](docs/ADMIN_GUIDE_ATALIAN.md), [Guide Fanystyle](docs/ADMIN_GUIDE_FANYSTYLE.md) |
| Comprendre les règles | [Parcours](docs/WORKFLOWS.md), [Rôles](docs/ROLES_AND_PERMISSIONS.md), [Stocks](docs/STOCK_MANAGEMENT.md), [Livraison](docs/DELIVERY.md), [Facturation](docs/BILLING.md) |
| Développer | [Architecture](docs/ARCHITECTURE.md), [Base](docs/DATABASE_SCHEMA.md), [Design](docs/DESIGN_SYSTEM.md), [Sécurité](docs/SECURITY.md), [Tests](docs/TESTING.md) |
| Mettre en service | [Déploiement](docs/DEPLOYMENT.md), [Intégrations](docs/INTEGRATIONS.md) |
| Suivre et décider | [Plan](docs/PLAN.md), [Décisions et hypothèses](docs/DECISIONS_AND_ASSUMPTIONS.md) |

**État : version locale de démonstration.** Elle n'est pas prête pour une ouverture réelle : voir [Sécurité](docs/SECURITY.md).
