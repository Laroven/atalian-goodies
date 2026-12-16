-- Le journal ne doit pas révéler au client les éléments internes du prestataire :
-- fournisseurs, réapprovisionnements et coûts ne sont lisibles qu'avec un droit interne.
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'audit_logs' loop
    execute format('drop policy %I on audit_logs', p.policyname);
  end loop;
end $$;
create policy audit_logs_read on audit_logs for select to app_user using (
  organization_id = app.org() and app.can('audit.view')
  and (entity not in ('suppliers', 'replenishment', 'product_costs') or app.can('catalog.costs'))
);
