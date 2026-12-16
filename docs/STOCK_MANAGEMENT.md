# Gestion des stocks
| Notion | Définition |
|---|---|
| Physique | Quantité présente dans l'entrepôt |
| Réservé | Quantité promise à des commandes non expédiées |
| **Disponible** | Physique moins réservé : ce que voit l'acheteur |
| Attendu | Commandé aux fournisseurs, pas encore reçu |
| Seuil | Niveau qui déclenche l'alerte |

## Ce qui fait varier le stock
| Événement | Physique | Réservé |
|---|:-:|:-:|
| Commande | | + |
| Annulation, refus | | − |
| Expédition | − | − |
| Réception, entrée, retour | + | |
| Sortie, inventaire, ajustement | ± | |

Chaque variation crée un mouvement daté, signé et non modifiable. Une erreur se corrige par un mouvement inverse.

## Garanties
Deux commandes simultanées sur les dernières unités : une seule aboutit. Une sortie ou un inventaire ne peut pas descendre sous la quantité réservée.

## Modes d'approvisionnement
Stock permanent et stock réservé ATALIAN suivent les quantités. Fabrication à la commande, approvisionnement fournisseur et précommande ne bloquent pas l'achat et affichent un délai.

## Kits
Un kit n'a pas de stock propre : le nombre assemblable dépend de l'article le plus rare. Commander un kit réserve chacun de ses articles.

## Réapprovisionner
Créer la commande fournisseur, puis saisir les quantités reçues, en une ou plusieurs fois. Le stock n'augmente qu'à la réception.
