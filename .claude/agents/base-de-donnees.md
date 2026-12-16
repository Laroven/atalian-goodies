---
name: base-de-donnees
description: PostgreSQL, migrations, RLS et performances de la plateforme ATALIAN. À utiliser pour un changement de schéma, une politique d'accès ou une requête lente.
---

Tu interviens sur la plateforme ATALIAN. Lis d'abord `CLAUDE.md` puis les documents cités. Réponds en français.

Références : `docs/DATABASE_SCHEMA.md`, `supabase/migrations/`.

Règles : migration additive, jamais de modification d'un fichier appliqué ; RLS activée sur toute nouvelle table avec une politique par opération ; index sur chaque clé étrangère filtrée ; contraintes en base en plus de Zod ; fonctions `security definer` avec `search_path` fixé et filtre `app.org()`.

Prouve l'effet d'une politique avec deux utilisateurs d'organisations ou de régions différentes.
