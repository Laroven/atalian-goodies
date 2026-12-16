# Rôles et permissions
Un utilisateur a un rôle ; un rôle réunit des droits. Les droits sont modifiables dans **Rôles et permissions** (administrateur Fanystyle). Tableau des valeurs par défaut :

| Droit | Collab. | Régional | Com. | Admin ATALIAN | Admin Fany. | Commercial | Graphisme | Production | Logistique | Administration |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Consulter le catalogue | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| Gérer produits, catégories, variantes, tarifs et kits |  |  |  |  | ● | ● |  |  |  |  |
| Voir les prix d'achat et marges (interne Fanystyle) 🔒 |  |  |  |  | ● | ● |  |  |  |  |
| Vérifier l'éligibilité RSE |  |  |  | ● | ● |  |  |  |  |  |
| Gérer les fournisseurs (interne Fanystyle) 🔒 |  |  |  |  | ● | ● |  |  | ● |  |
| Passer commande | ● | ● | ● | ● | ● |  |  |  |  |  |
| Voir ses commandes | ● | ● | ● | ● | ● |  |  |  |  |  |
| Voir les commandes de sa région |  | ● |  |  | ● |  |  |  |  |  |
| Voir toutes les commandes |  |  |  | ● | ● | ● | ● | ● | ● | ● |
| Traiter les commandes et la production |  |  |  |  | ● |  |  | ● |  |  |
| Valider les supports de communication |  |  | ● |  |  |  |  |  |  |  |
| Gérer les expéditions |  |  |  |  | ● |  |  |  | ● |  |
| Consulter les stocks |  |  |  |  | ● |  |  | ● | ● |  |
| Gérer les stocks |  |  |  |  | ● |  |  |  | ● |  |
| Gérer les réapprovisionnements 🔒 |  |  |  |  | ● |  |  |  | ● |  |
| Soumettre une demande | ● | ● | ● | ● | ● |  |  |  |  |  |
| Traiter les demandes de produits |  |  |  |  | ● | ● | ● |  |  |  |
| Suivre les recherches sans résultat |  |  |  | ● | ● | ● |  |  |  |  |
| Voir les utilisateurs de sa région |  | ● |  |  | ● |  |  |  |  |  |
| Gérer les collaborateurs de sa région |  |  |  |  | ● |  |  |  |  |  |
| Voir tous les utilisateurs |  |  |  | ● | ● |  |  |  |  |  |
| Gérer les utilisateurs |  |  |  | ● | ● |  |  |  |  |  |
| Gérer les rôles et permissions |  |  |  |  | ● |  |  |  |  |  |
| Gérer régions, agences, centres de coût et adresses |  |  |  | ● | ● |  |  |  |  |  |
| Consulter la facturation |  |  |  | ● | ● |  |  |  |  | ● |
| Préparer les regroupements de facturation |  |  |  |  | ● |  |  |  |  | ● |
| Statistiques de sa région |  | ● |  |  | ● |  |  |  |  |  |
| Statistiques globales |  |  |  | ● | ● | ● |  |  |  | ● |
| Exporter les données autorisées |  | ● |  | ● | ● | ● |  |  |  | ● |
| Modifier les contenus du site |  |  | ● |  | ● |  | ● |  |  |  |
| Modifier les paramètres |  |  |  |  | ● |  |  |  |  |  |
| Consulter le journal d'activité |  |  |  | ● | ● |  |  |  |  |  |

🔒 Réservé à Fanystyle : ne peut être attribué à un rôle ATALIAN, ni depuis l'écran, ni par un appel direct.

## Périmètre des données
| Rôle | Commandes visibles |
|---|---|
| Collaborateur | Les siennes |
| Responsable régional | Celles de sa région |
| Service communication | Les siennes et celles contenant un support à valider |
| Administrateur ATALIAN, équipes Fanystyle | Toutes celles d'ATALIAN |

## Garde-fous
- **Celui qui fabrique ne valide pas.** Le droit de valider les supports ne peut être donné à aucun rôle Fanystyle. Les comptes qui le détiennent sont créés et modifiés par l'administrateur ATALIAN ; Fanystyle peut seulement les désactiver en urgence.
- Personne ne modifie les droits de son propre rôle.
- Ces règles sont vérifiées par l'application et par la base.
- Personne ne modifie l'état de son propre compte, ni n'attribue un rôle supérieur à ses droits.
- L'administrateur ATALIAN ne voit ni ne gère les comptes Fanystyle.
- Désactiver un compte ou changer son rôle ferme aussitôt ses sessions.
- Les administrateurs et les valideurs doivent utiliser la double authentification en production.
- Changer l'adresse d'un compte annule ses anciens liens, ferme ses sessions et prévient l'ancienne adresse.
