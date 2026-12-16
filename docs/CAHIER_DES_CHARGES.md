# Cahier des charges
## Objectif
Offrir aux équipes ATALIAN un point unique pour commander des goodies, des kits de bienvenue et des supports de communication conformes à la marque, et donner à ATALIAN et à Fanystyle une vision fiable des commandes, des stocks et des dépenses.

## Utilisateurs
| Profil | Besoin principal |
|---|---|
| Collaborateur ATALIAN | Trouver, personnaliser, commander et suivre |
| Responsable régional | Suivre les commandes et dépenses de sa région |
| Service communication | Valider les supports avant impression |
| Administrateur ATALIAN | Gérer les utilisateurs et l'organisation, piloter |
| Équipes Fanystyle | Catalogue, production, stock, expédition, préparation de la facturation |

## Périmètre fonctionnel
| Domaine | Contenu | État |
|---|---|---|
| Accès privé | Connexion, invitation, mot de passe oublié, double authentification | En place |
| Catalogue | Recherche tolérante, filtres, variantes, prix dégressifs, favoris | En place |
| Kits de bienvenue | Composition libre, stock calculé sur les articles | En place |
| Supports de communication | Personnalisation, dépôt de fichier, validation par version | En place |
| Commande | Panier, rattachements, adresse, suivi, annulation, nouvelle commande | En place, sans paiement en ligne |
| Besoins non couverts | Demande de produit, recherches sans résultat | En place |
| Back-office | Modules affichés selon les droits de chacun | En place |
| Stock et réapprovisionnement | Réservations, mouvements, seuils, réceptions | En place |
| Livraison | Expéditions partielles, bon de livraison, suivi saisi à la main | En place ; transporteur non connecté |
| Facturation | Regroupements, export, rattachement de la facture officielle | En place ; logiciel de gestion non connecté |
| Pilotage | Indicateurs, filtres, exports CSV et Excel | En place |
| E-mails | Messages préparés et consultables | Capturés ; envoi réel à connecter |

## Exigences
- **Catalogue entièrement écoresponsable** : un article ne peut être publié qu'avec un dossier RSE complet, au moins un justificatif et une vérification datée.
- **Confidentialité** : coûts d'achat, marges et fournisseurs restent internes à Fanystyle.
- **Validation obligatoire des kakémonos** : aucune production avant l'accord, et un visuel modifié doit être validé de nouveau.
- **Traçabilité** : chaque action sensible est journalisée.
- **Accessibilité** : niveau visé WCAG 2.2 AA. **Support** : ordinateur, tablette, mobile.

## Hors périmètre actuel
Paiement en ligne, émission de factures officielles, connexion à un transporteur, application mobile, plusieurs langues.

## Sources
Cahier des besoins et charte fournis dans `documents/`, références visuelles dans `assets/references/`. Points restant à confirmer : [Décisions et hypothèses](DECISIONS_AND_ASSUMPTIONS.md).
