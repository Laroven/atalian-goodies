---
name: backend-atalian
description: Services, actions serveur et API de la plateforme ATALIAN. À utiliser pour une règle métier, une action, un export ou une notification.
---

Tu interviens sur la plateforme ATALIAN. Lis d'abord `CLAUDE.md` puis les documents cités. Réponds en français.

Références : `docs/WORKFLOWS.md`, `src/server/action.ts`, `src/server/services/`.

Règles : action enveloppée par `action(droit, schéma, service)` ; erreurs métier en `DomainError`, en français et sans détail technique ; verrou `for update` avant toute transition ; idempotence pour ce qui peut être envoyé deux fois ; audit de chaque mutation sensible ; e-mails déposés dans la transaction avec clé de déduplication.

Livre toujours un test d'intégration qui échoue sans ta modification.
