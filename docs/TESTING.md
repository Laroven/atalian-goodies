# Tests
| Commande | Contenu |
|---|---|
| `npm run check` | Types, règles de code, 47 tests unitaires et d'intégration sur la base `atalian_test` |
| `npm run build && npm run test:e2e` | 76 tests au navigateur sur la version compilée, base jetable `atalian_parcours` |

La base de développement n'est jamais modifiée par les tests.

## Ce qui est couvert
- **Règles** : paliers, TVA, statuts, montants, CSV, mots de passe, TOTP.
- **Sécurité** : cloisonnement par personne, région et organisation, coûts invisibles côté ATALIAN, escalade de privilèges, fichiers déguisés, liens signés, journal inaltérable.
- **Commerce** : double envoi, dernière unité disputée, kits, panier mixte, versions de visuels, expédition partielle, facturation unique.
- **Parcours complet** : commande, modification demandée, nouvelle version, accord, production, deux expéditions, livraison, nouvelle commande, facturation.
- **Accès** : 28 pages du back-office vérifiées pour 7 rôles, toutes les pages et API sans connexion.
- **Interface** : 42 pages contrôlées avec axe-core (WCAG 2.2 A et AA), en 375, 820 et 1440 px, console vide ; clavier et fenêtres modales.

## Limites
Les contrôles automatiques ne détectent qu'une partie des défauts d'accessibilité : un test avec lecteur d'écran reste à faire. Pas de test de charge. Navigateur testé : Chromium ; Safari et Firefox restent à vérifier.

## Comptes de démonstration
Fictifs, refusés en production. Mot de passe commun : constante `DEMO_PASSWORD` dans `scripts/seed/demo-accounts.ts`.

| Identifiant | Rôle |
|---|---|
| `collaborateur`, `collaborateur2` | Collaborateur |
| `regional` | Responsable régional |
| `communication` | Service communication |
| `admin.atalian` | Administrateur ATALIAN |
| `admin.fanystyle` | Administrateur Fanystyle |
| `commercial.fanystyle`, `graphisme.fanystyle`, `production.fanystyle`, `logistique.fanystyle`, `facturation.fanystyle` | Équipes Fanystyle |

`npm run db:reset` remet la démonstration dans son état initial.
