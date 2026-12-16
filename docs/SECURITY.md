# Sécurité
> **Cette version n'est pas déclarée sûre pour la production.** Une revue indépendante et un test d'intrusion sont requis avant l'ouverture réelle.

## Mesures en place
| Sujet | Mesure |
|---|---|
| Accès | Aucune page ni API sans session. Comptes créés sur invitation |
| Mots de passe | 12 caractères minimum, hachage scrypt, jamais stockés ni affichés en clair |
| Sessions | Jeton aléatoire conservé sous forme d'empreinte, cookie `HttpOnly`, 12 h maximum, 60 min d'inactivité, fermeture immédiate à la désactivation |
| Double authentification | Application d'authentification (TOTP), secret chiffré en AES-256-GCM, obligatoire pour les administrateurs et les valideurs en production, réinitialisable par un administrateur |
| Force brute | 6 essais par compte et 60 par adresse IP sur 15 minutes, réponse identique si le compte n'existe pas |
| Autorisations | Contrôle sur la page, dans l'action, dans le service et en base (RLS) |
| Données internes | Coûts, marges et fournisseurs exclus des pages, API, exports et journaux ATALIAN |
| Séparation des rôles | Fanystyle ne peut ni valider un support, ni créer ou modifier un compte valideur |
| Liens d'accès | Invitations et réinitialisations chiffrées, masquées dans la boîte d'envoi hors développement |
| Fichiers | Type réel vérifié, 20 Mo maximum, PDF actifs en quarantaine, liens signés et personnels de 15 minutes |
| Navigateur | CSP avec nonce, interdiction d'affichage en cadre, pas d'indexation |
| Exports | Formules neutralisées dans les CSV, téléchargements journalisés |
| Traçabilité | Journal en ajout seul |

## Limites connues
- Pas d'antivirus : les fichiers portent l'état « non analysé ». Un service est à connecter.
- La limitation des essais dépend de l'adresse IP transmise : configurer `TRUST_PROXY` selon l'hébergeur.
- L'analyse des PDF est heuristique : un contenu compressé peut lui échapper.
- L'administrateur Fanystyle crée le premier administrateur ATALIAN : vérifier l'identité de cette personne par un autre canal.
- Les échecs de connexion sont journalisés mais ne déclenchent pas d'alerte.
- Les styles en ligne sont autorisés par la CSP.
- Pas de supervision ni d'alerte de sécurité dans la version locale.

## Revue interne du 16 décembre 2026
Une revue du code, menée par un agent distinct de celui qui l'a écrit, a relevé 12 défauts (4 élevés, 5 moyens, 3 faibles). Tous ont été corrigés et 11 sont couverts par un test automatique ; le douzième (cache des images entre organisations) a été corrigé et relu. Cette revue ne remplace pas un audit externe.

## Avant la production
1. Revue de code et test d'intrusion par un tiers.
2. Antivirus sur les fichiers, sauvegardes chiffrées et restauration testée.
3. Secrets dédiés, rotation documentée, URL d'administration absente du serveur applicatif.
4. Contrats et registre RGPD : sous-traitants, durées de conservation, droits des personnes.
5. Supervision des erreurs sans données personnelles.
6. Procédure d'incident et contacts.

## Données personnelles
Nom, e-mail professionnel, fonction, rattachement, adresses de livraison, commandes. Les recherches sans résultat ne contiennent pas d'identité. Durées à valider par ATALIAN.

## Signaler un problème
Prévenir le responsable de la plateforme chez Fanystyle, sans diffuser le détail ni joindre d'identifiants.
