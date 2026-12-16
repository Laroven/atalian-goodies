# Parcours et statuts
## Commander
1. Le collaborateur ajoute des articles au panier ; quantités minimales, multiples et paliers sont contrôlés.
2. Il choisit adresse, mode de livraison et rattachement (agence, centre de coût).
3. À la confirmation, les prix sont recalculés côté serveur. S'ils ont changé depuis l'affichage, la commande est refusée et le nouveau total présenté.
4. Le stock est réservé, la commande numérotée, les personnes concernées prévenues. Un double clic ne crée qu'une commande.

Aucun paiement n'est demandé.

## Statuts d'une ligne
```
Commande reçue ──────────────┐
En attente de validation ─► Validée ─► Approvisionnement / Préparation / Production ─► Prête ─► Expédiée ─► Livrée
        │        ▲
        ▼        └── nouvelle version
Modification demandée        Refusée (ligne clôturée)        Annulée (jusqu'à « Prête »)
```
Le statut de la commande est celui de sa ligne la moins avancée ; « Expédiée partiellement » apparaît dès qu'une partie est partie.

## Valider un support
1. La demande contient titre, message, consignes et fichier éventuel : c'est la version 1.
2. Sans fichier, le graphisme Fanystyle est prévenu et dépose le visuel qu'il a composé : c'est une nouvelle version.
3. Le service communication **approuve**, **demande une modification** ou **refuse**. Un commentaire est obligatoire dans les deux derniers cas.
4. Une modification crée une nouvelle version, qui repart en validation. Les versions précédentes restent consultables.
5. L'accord porte sur un visuel réel et sur une version précise : sans fichier, il est impossible d'approuver. Déposer un nouveau visuel annule l'accord tant que la production n'a pas commencé ; ensuite, le visuel est figé.

Par défaut, les kakémonos sont concernés. La règle se règle par catégorie (elle vaut pour ses sous-catégories) ou par produit. Un kit qui contient un support concerné est lui aussi soumis à validation.

## Panier mixte
Réglage dans **Paramètres** : traiter sans attendre les articles qui ne nécessitent pas de validation (par défaut), ou bloquer toute la commande jusqu'à la décision.

## Annuler
Le collaborateur peut annuler, avec un motif, tant que la préparation n'a pas commencé. Ensuite, seule l'équipe Fanystyle peut annuler une ligne. Le stock réservé est libéré, la demande de validation est close, et une ligne annulée ne peut plus repartir.

## Publier un produit
Brouillon → En attente de vérification → Validé ou Refusé. La publication exige un dossier RSE complet et un justificatif. Modifier le dossier RSE retire l'article du catalogue jusqu'à une nouvelle vérification. Un produit n'est jamais supprimé : il est archivé.

## Demander un produit
Nouvelle → Analyse → Recherche fournisseur → Acceptée, Ajoutée ou Refusée (avec réponse). Une demande peut être transformée en brouillon de produit. Le demandeur est prévenu à chaque étape.

## Recherches sans résultat
Seules les recherches validées sont enregistrées, sans identité. Les termes proches sont regroupés, une même personne compte une fois par jour. Durée de conservation réglable.
