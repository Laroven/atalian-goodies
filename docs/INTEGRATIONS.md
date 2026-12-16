# Intégrations
**Aucun service externe n'est connecté.** Les points de branchement existent ; chaque connexion demande un compte, un accord et parfois un abonnement.

| Service | Rôle | Point de branchement | Ce qu'il faut |
|---|---|---|---|
| Supabase PostgreSQL | Base hébergée | Trois URL de connexion, migrations compatibles | Compte et région UE |
| Supabase Storage | Fichiers privés | `src/server/adapters/storage.ts` | Compartiment privé, clé serveur |
| Supabase Auth ou SSO | Identité | `src/server/auth/accounts.ts` | Choix d'ATALIAN (Entra ID, Google…) |
| Resend ou SMTP | E-mails | `src/server/services/mail.ts`, table `email_outbox` | Domaine d'envoi, SPF, DKIM, DMARC |
| Antivirus | Analyse des fichiers | `files.scan_status` | Choix du service |
| Promotool ou autre | Facturation | Export CSV et Excel | Exemple de fichier d'import |
| Transporteur | Étiquettes et suivi | `src/server/services/shipments.ts` | Contrat et accès API |
| Supervision | Erreurs | À ajouter | Choix du service, filtrage des données personnelles |

## E-mails
Chaque message est déposé dans la même transaction que l'action métier, avec une clé qui empêche les doublons. Aujourd'hui il reste dans la boîte d'envoi consultable en back-office. Connecter un fournisseur consiste à ajouter un transport et un traitement périodique des messages en attente.

## Authentification et Supabase
La version locale utilise sa propre authentification pour fonctionner sans compte externe. Le choix de Supabase Auth reste ouvert : les permissions et la RLS ne dépendent pas de la façon dont la personne s'est identifiée.
