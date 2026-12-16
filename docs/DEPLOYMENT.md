# Déploiement
**Rien n'est déployé.** Cette procédure est à suivre après accord et revue de sécurité.

## Préparer un environnement
1. Créer une base PostgreSQL 17 en région UE et une base séparée par environnement.
2. Renseigner les variables de `.env.example` dans le gestionnaire de secrets de l'hébergeur. `APP_ENV` vaut `staging` ou `production`.
3. Depuis un poste d'administration, avec `APP_URL` et les trois URL de base dans l'environnement : `node scripts/install.ts "adresse" "Prénom Nom"`. La commande crée les tables, les rôles et le premier administrateur Fanystyle, sans donnée de démonstration, puis affiche son lien d'activation (24 h, usage unique). L'URL d'administration ne va jamais sur le serveur applicatif.
4. Programmer chaque jour `node scripts/maintenance.ts` (sessions, liens et compteurs expirés).
5. `npm ci`, `npm run check`, `npm run build`, `npm run start`.

## Points à traiter avant la première mise en ligne
- [x] Création du premier administrateur sans compte de démonstration (essayée sur une base vide)
- [ ] Adaptateur de stockage persistant : un hébergement sans disque perd les fichiers locaux
- [ ] Transport e-mail : sans lui, invitations et réinitialisations ne partent pas
- [x] Migration d'une base distante : `node scripts/install.ts` sans argument
- [ ] Textes juridiques, catalogue réel
- [ ] Antivirus, supervision, sauvegardes
- [ ] Revue de sécurité indépendante

## Sauvegarde et retour arrière
Sauvegarde quotidienne chiffrée, conservée 30 jours, avec restauration mesurée avant l'ouverture puis chaque trimestre (valeurs proposées, à valider). Le code revient à la version précédente par Git. Une migration se corrige par une nouvelle migration.

## Mise à jour
Branche, contrôles, préproduction, recette, production en heures creuses, vérification d'une commande complète.
