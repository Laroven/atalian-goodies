# Déploiement
**Rien n'est déployé.** Cette procédure est à suivre après accord et revue de sécurité.

## Préparer un environnement
1. Créer une base PostgreSQL 17 en région UE et une base séparée par environnement.
2. Renseigner les variables de `.env.example` dans le gestionnaire de secrets de l'hébergeur. `APP_ENV` vaut `staging` ou `production`.
3. Depuis un poste d'administration : `DATABASE_URL_ADMIN=… node scripts/db.ts migrate`. Cette URL ne va jamais sur le serveur applicatif.
4. `npm ci`, `npm run check`, `npm run build`, `npm run start`.

## Points à traiter avant la première mise en ligne
- [ ] Commande de création du premier administrateur (aucun compte de démonstration n'est créé en production)
- [ ] Adaptateur de stockage persistant : un hébergement sans disque perd les fichiers locaux
- [ ] Transport e-mail : sans lui, invitations et réinitialisations ne partent pas
- [ ] `scripts/db.ts` démarre une instance locale : prévoir une commande de migration sans démarrage
- [ ] Référentiel sans démonstration, textes juridiques, catalogue réel
- [ ] Antivirus, supervision, sauvegardes
- [ ] Revue de sécurité indépendante

## Sauvegarde et retour arrière
Sauvegarde quotidienne chiffrée, conservée 30 jours, avec restauration mesurée avant l'ouverture puis chaque trimestre (valeurs proposées, à valider). Le code revient à la version précédente par Git. Une migration se corrige par une nouvelle migration.

## Mise à jour
Branche, contrôles, préproduction, recette, production en heures creuses, vérification d'une commande complète.
