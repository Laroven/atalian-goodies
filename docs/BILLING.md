# Facturation
La plateforme **prépare** les éléments à facturer. Elle n'émet pas de facture : l'original vient du logiciel de gestion de Fanystyle.

## Déroulé
1. Choisir une période et un regroupement : national, région, agence, entité juridique, centre de coût ou commande.
2. Contrôler l'aperçu (les commandes facturables hors période sont signalées), puis créer les regroupements (`REG-AAAA-00000`).
3. Valider et exporter en CSV ou Excel.
4. Émettre la facture dans le logiciel de gestion, puis reporter son numéro et son fichier. Les commandes passent à « Facturée ».

Une commande ne peut figurer que dans un regroupement actif. Annuler un regroupement avant export rend ses commandes facturables. Les lignes refusées ou annulées ne sont jamais facturées. Avant d'être facturable, une commande affiche « Pas encore facturable ».

## Réglages
Regroupement par défaut, périodicité convenue, moment où une commande devient facturable (commande, expédition ou livraison). Par défaut : région, mensuel, à l'expédition.

## Format d'export
Une ligne par article : regroupement, commande, date, client facturé, demandeur, région, agence, entité, centre de coût, référence, désignation, quantité, prix unitaire HT, total HT, livraison HT, TVA. La livraison figure sur la première ligne de chaque commande.

## Promotool
**Non connecté.** Aucune hypothèse n'est faite sur une API. Il faut un exemple de fichier d'import accepté pour adapter les colonnes (`src/app/api/exports/[type]/route.ts`).

## À confirmer
Taux de TVA, conditions de paiement, entités facturées, traitement des avoirs.
