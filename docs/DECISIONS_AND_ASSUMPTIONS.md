# Décisions et hypothèses
## Décisions techniques
| Décision | Raison | Réversible ? |
|---|---|---|
| PostgreSQL local isolé plutôt que Supabase hébergé | Version locale complète sans créer de compte | Oui, migrations compatibles |
| Authentification intégrée | Même raison ; permissions indépendantes du mode de connexion | Oui |
| Deux rôles de base, RLS active | Défense même si une page oublie un contrôle | Non souhaité |
| Argent en centimes | Aucun écart d'arrondi | Non |
| Statut de commande déduit | Pas d'incohérence entre lignes et commande | Non |
| Montant dû calculé à l'affichage | La commande reste une photographie ; refus et annulations en sont déduits | Oui |
| Retour d'une étape avec motif | Corriger une erreur de pointage sans annuler la ligne | Oui |
| Générateur Excel interne | Évite une dépendance | Oui |
| Regroupements numérotés `REG-` | Ne pas les confondre avec une facture | Oui |
| Décision sur les visuels réservée à la communication | Séparation des responsabilités, vérifiée en base | Non souhaité |

## Hypothèses à valider
| Sujet | Valeur retenue | Qui décide |
|---|---|---|
| Bleu nuit #14283A | Issu des références, absent de la charte | ATALIAN |
| Logo | Version sans « Global Services » | ATALIAN |
| Supports à valider | Kakémonos uniquement | ATALIAN |
| Panier mixte | Les autres articles partent sans attendre | ATALIAN et Fanystyle |
| Agences proposées à la commande | Celles de la région du demandeur | ATALIAN |
| Palier de prix et quantité minimale | Comptés par taille et par couleur, sans cumul | Fanystyle |
| Frais de livraison après un refus partiel | Inchangés | Fanystyle |
| Réservation du stock | Dès la commande | Fanystyle |
| Facturation | Par région, mensuelle, à l'expédition | ATALIAN et Fanystyle |
| TVA | 20 % | Comptabilité |
| Vérification RSE | Administrateurs ATALIAN et Fanystyle | ATALIAN |
| Critères RSE | Liste provisoire | ATALIAN |
| Régions, agences, centres de coût | Fictifs | ATALIAN |
| Délais et frais de livraison | Fictifs | Fanystyle |
| Conservation des recherches | 365 jours | ATALIAN (DPO) |
| Sessions | 12 h maximum, 60 min d'inactivité | ATALIAN (DSI) |
| Textes juridiques | À rédiger | Juristes |

## Éléments provisoires
Visuels 3D, articles, prix, stocks, personnes, adresses, commandes, dossiers RSE, adresse de support. Tous sont modifiables en back-office ou remplacés par le chargement des données réelles.

## Constat sur les fichiers fournis
La vidéo de `assets/references` a servi d'ambiance, pas de modèle. Les logos visibles sur les images de référence n'ont pas été repris : seuls les fichiers officiels sont utilisés.
