# Tests
| Commande | Contenu |
|---|---|
| `npm run check` | Types, règles de code, 65 tests unitaires et d'intégration sur la base `atalian_test` |
| `npm run build && npm run test:e2e` | 84 tests au navigateur sur la version compilée, base jetable `atalian_parcours` |

La base de développement n'est jamais modifiée par les tests.

## Ce qui est couvert
- **Règles** : paliers, TVA, statuts, montants, CSV, mots de passe, TOTP.
- **Sécurité** : cloisonnement par personne, région et organisation, coûts invisibles côté ATALIAN, escalade de privilèges, fichiers déguisés, liens signés, journal inaltérable, séparation entre fabrication et validation.
- **Commerce** : double envoi, dernière unité disputée, kits, panier mixte, versions de visuels, montant après refus, files de travail, traitement groupé, recherche par référence, expédition partielle, facturation unique.
- **Parcours complet** : commande, modification demandée, nouvelle version, accord, production, deux expéditions, livraison, nouvelle commande, refus, facturation.
- **Accès** : 28 pages du back-office vérifiées pour 7 rôles, toutes les pages et API sans connexion.
- **Interface** : 42 pages contrôlées avec axe-core (WCAG 2.2 A et AA), en 375, 820 et 1440 px, console vide ; focus au clavier après une action, fenêtres modales, sortie sans enregistrer.

## Performance mesurée
Version compilée, sur l'ordinateur de développement, médiane de trois chargements à froid.

| Page | Affichage principal (LCP) | Poids |
|---|---|---|
| Accueil, ordinateur | 0,4 s | 556 Ko |
| Catalogue, ordinateur | 0,4 s | 487 Ko |
| Accueil, mobile simulé (1,6 Mbit/s, processeur ralenti 4 fois) | 1,3 s | 479 Ko |
| Tableau de bord, ordinateur | 0,4 s | 551 Ko |

Aucun décalage de mise en page. Ces valeurs locales ne préjugent pas de l'hébergement réel.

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
