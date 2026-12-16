# Schéma de la base
PostgreSQL 17, 65 tables. Migrations dans `supabase/migrations`, au format attendu par Supabase.

| Domaine | Tables |
|---|---|
| Organisation | organizations, legal_entities, regions, agencies, cost_centers, addresses, billing_entities |
| Identité | profiles, memberships, roles, permissions, role_permissions, local_credentials, mfa_factors, sessions, auth_tokens, rate_events |
| Catalogue | categories, products, product_variants, price_tiers, product_images, product_documents, kits, kit_items, favorites, search_synonyms |
| RSE | sustainability_criteria, product_criteria, product_sustainability, product_certifications |
| Interne Fanystyle | suppliers, product_costs, replenishments, replenishment_items |
| Stock | warehouses, inventory, inventory_movements, stock_reservations |
| Commandes | carts, cart_items, orders, order_items, order_status_history, shipping_methods |
| Validation | artwork_versions, approval_requests, approval_history |
| Livraison | shipments, shipment_items |
| Facturation | billing_batches, billing_batch_orders, invoice_references |
| Besoins | product_requests, search_gaps, search_events |
| Plateforme | files, notifications, notification_preferences, notification_rules, email_outbox, site_settings, content_blocks, counters, audit_logs |

## Conventions
- Identifiants UUID. Numéros lisibles (`CMD-`, `EXP-`, `REG-`, `APP-`) attribués par compteur annuel.
- Montants en centimes (`*_cents`), taux en points de base (`*_bp`).
- Chaque table métier porte `organization_id` ou s'y rattache.
- `is_demo` signale les données fictives.

## Accès
La RLS est active. Le contexte (`app.user_id`, `app.org_id`) est fixé au début de chaque transaction ; sans contexte, aucune ligne n'est renvoyée. `app.can('droit')` lit les droits du rôle. Les tables d'authentification sont inaccessibles à `app_user`.

## Garanties portées par la base
- Stock physique jamais inférieur au réservé, jamais négatif.
- Un produit ne devient « validé » qu'avec matières, vérification datée et justificatif.
- Une certification exige un numéro et un document.
- Une commande n'appartient qu'à un regroupement actif.
- Journaux et historiques : ni modification ni suppression.
- Entrées d'audit relatives aux fournisseurs et réapprovisionnements masquées à ATALIAN.

## Faire évoluer le schéma
Créer `supabase/migrations/AAAAMMJJhhmmss_sujet.sql`, puis `npm run db:migrate`. Ne pas modifier un fichier déjà appliqué.
