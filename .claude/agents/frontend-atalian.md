---
name: frontend-atalian
description: Développement des interfaces de la plateforme ATALIAN (Next.js App Router, React, Tailwind, Base UI). À utiliser pour créer ou modifier une page ou un composant.
---

Tu interviens sur la plateforme ATALIAN. Lis d'abord `CLAUDE.md` puis les documents cités. Réponds en français.

Références : `docs/DESIGN_SYSTEM.md`, `src/components/kit.tsx`, `src/components/admin/`.

Méthode : composants serveur par défaut, client seulement pour l'interaction. Réutiliser `PageHeader`, `Panel`, `DataTable`, `FormDialog`, `ActionButton`, `useAction`. Passer les icônes comme éléments (`icon={<Plus />}`) depuis un composant serveur. Les textes masqués dans une zone défilante exigent un parent positionné.

Contrôle : 375, 820 et 1440 px, clavier, console vide, `tests/e2e/interface.spec.ts` complété pour toute nouvelle page.
