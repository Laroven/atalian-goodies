# Design system
Direction : outil interne de grand groupe. Dense, calme, précis. L'orange ATALIAN signale l'action ; tout le reste sert la lecture.

## Couleurs
| Jeton | Valeur | Usage |
|---|---|---|
| `orange` | #EC732C | Orange de la charte : aplats, soulignements. Jamais pour du texte sur blanc |
| `orange-deep` | #B94D0D | Boutons, liens, graphiques : variante lisible de l'orange |
| `night` | #14283A | Titres, navigation. **Absent de la charte, à valider par ATALIAN** |
| `grey` | #4C575F | Texte secondaire |
| `leaf`, `cyan`, `sun` | #77AD1C, #00B5DD, #FCC400 | Couleurs du symbole : états et RSE, en teintes claires |
| `surface`, `line` | #F5F6F8, #DCE1E5 | Fonds et séparations |

Les variantes `-deep` et `-tint` garantissent le contraste. Un état est toujours écrit en toutes lettres, jamais porté par la seule couleur.

## Typographie
Montserrat pour les titres, Inter pour le texte, fichiers hébergés dans `src/fonts`. Corps 15 px. Chiffres alignés (`tnum`) dans les tableaux.

## Logo
Fichiers officiels dans `public/brand/` (issus de `assets/logos`). Ne pas recolorer, déformer ni redessiner. Version blanche sur fond sombre uniquement. La charte montre aussi une version avec « Global Services » : fichier non fourni.

## Composants
| Composant | Fichier |
|---|---|
| En-tête de page, fil d'Ariane, badge, message, champ, totaux, pagination | `components/kit.tsx` |
| Tableau avec recherche, filtres, tri et pagination | `components/admin/data-table.tsx` |
| Formulaire en fenêtre et action confirmée | `components/admin/form-dialog.tsx` |
| Indicateur, classement, exports | `components/admin/kit.tsx` |
| Panneau, progression, ligne de commande, historique | `components/order/parts.tsx` |

## Règles
- Un seul bouton principal par zone. Verbe à l'infinitif, sans ambiguïté.
- Confirmation pour ce qui ne s'annule pas. Message de succès après chaque action.
- Erreur affichée sous le champ concerné, avec la manière de corriger.
- Graphiques : une série, une couleur, valeurs disponibles en tableau.
- Mouvement discret (moins de 250 ms), supprimé si la personne l'a demandé à son système.
- Contour de focus toujours visible, cibles tactiles d'au moins 24 px, 44 px pour les actions principales sur mobile.

## Visuels provisoires
Les 75 images de `storage/demo` sont des rendus 3D réalisés pour la démonstration (`scripts/visuels-3d`). Elles se remplacent dans **Produits → Images et documents** et **Contenus du site**.
