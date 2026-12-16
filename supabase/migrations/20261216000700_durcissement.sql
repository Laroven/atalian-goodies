-- Corrections issues de la revue de sécurité du 16 décembre 2026.

-- 1. Une annulation ou un refus clôt aussi la demande de validation.
alter table approval_requests drop constraint if exists approval_requests_status_check;
alter table approval_requests add constraint approval_requests_status_check check (status in ('pending','changes_requested','approved','rejected','cancelled'));
alter table approval_history drop constraint if exists approval_history_action_check;
alter table approval_history add constraint approval_history_action_check check (action in ('submitted','resubmitted','approved','rejected','changes_requested','invalidated','cancelled'));

-- 2. Une ligne clôturée le reste ; l'accord exigé porte sur un visuel réel, celui de la version en cours.
create or replace function app.guard_order_item() returns trigger language plpgsql as $$
begin
  if (new.unit_price_cents, new.quantity, new.line_cents, new.product_ref, new.sku, new.name, new.requires_approval, new.components)
     is distinct from (old.unit_price_cents, old.quantity, old.line_cents, old.product_ref, old.sku, old.name, old.requires_approval, old.components) then
    raise exception 'Ligne de commande figée : prix, quantités et références sont immuables' using errcode = 'P0001';
  end if;
  if old.status in ('cancelled','rejected') and new.status is distinct from old.status then
    raise exception 'Ligne clôturée : son statut ne peut plus changer' using errcode = 'P0001';
  end if;
  if new.requires_approval and new.status is distinct from old.status
     and new.status in ('validated','preparing','sourcing','in_production','ready','partially_shipped','shipped','delivered')
     and not exists (select 1 from public.approval_requests a join public.artwork_versions v on v.id = a.approved_version_id
                     where a.order_item_id = new.id and a.status = 'approved' and a.approved_version_id = a.current_version_id and v.file_id is not null) then
    raise exception 'Validation communication requise avant traitement de cette ligne' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- 3. La validation s'hérite : exception du produit, sinon catégorie ou catégorie parente ; un kit suit ses articles.
create or replace function app.needs_approval(pid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(p.requires_approval, c.requires_approval or coalesce(parent.requires_approval, false))
      or (p.is_kit and exists (select 1 from kit_items k join product_variants v on v.id = k.variant_id join products x on x.id = v.product_id
            join categories xc on xc.id = x.category_id left join categories xp on xp.id = xc.parent_id
            where k.kit_product_id = p.id and coalesce(x.requires_approval, xc.requires_approval or coalesce(xp.requires_approval, false))))
  from products p join categories c on c.id = p.category_id left join categories parent on parent.id = c.parent_id where p.id = pid $$;
grant execute on function app.needs_approval(uuid) to app_user, app_service;

-- 4. Étanchéité des rôles, y compris si le code applicatif se trompe.
create or replace function app.guard_role_permission() returns trigger language plpgsql as $$
declare side_ text; begin
  select side into side_ from public.roles where id = new.role_id;
  if side_ = 'client' and new.permission_key in ('catalog.costs','catalog.manage','suppliers.manage','orders.manage','artwork.prepare','shipments.manage','stock.view','stock.manage','replenishment.manage','requests.manage','roles.manage','billing.manage','settings.manage') then
    raise exception 'Droit interne au prestataire' using errcode = 'P0001';
  end if;
  if side_ = 'provider' and new.permission_key = 'approvals.review' then
    raise exception 'La validation des supports revient au client' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard before insert or update on role_permissions for each row execute function app.guard_role_permission();

-- 5. Journal : liste d'autorisation côté client. Stocks, motifs libres, fournisseurs, documents et réglages internes restent chez le prestataire.
drop policy audit_logs_read on audit_logs;
create policy audit_logs_read on audit_logs for select to app_user using (
  organization_id = app.org() and app.can('audit.view') and (app.can('catalog.costs') or (
    entity in ('platform','order','order_item','approval_request','shipment','product','billing_batch','profile','session','regions','agencies','cost_centers','addresses','legal_entities','product_request','search_gap','sustainability_criteria','categories','content_block')
    and action <> 'product.document_added'))
);

-- 6. Documents internes : la vérification RSE n'ouvre que les justificatifs RSE.
drop policy lecture on product_documents;
create policy lecture on product_documents for select to app_user using (
  app.sees_product(product_id) and (is_client_visible or app.can('catalog.manage') or (app.can('sustainability.review') and kind in ('rse_evidence','certificate')))
);

-- 7. Les e-mails porteurs d'un lien d'accès ne sont lisibles qu'à travers le service d'envoi (contenu chiffré).
alter table email_outbox add column secret_html text;

-- 8. Savoir qu'un compte a activé la double authentification, sans accès à la table des secrets.
create or replace function app.has_mfa(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from mfa_factors f join memberships m on m.user_id = f.user_id where f.user_id = uid and f.confirmed_at is not null and m.organization_id = app.org()) $$;
grant execute on function app.has_mfa(uuid) to app_user, app_service;
