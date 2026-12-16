import "server-only";
import type { Session } from "../auth/accounts";
import { withUser } from "../db";
/** Listes courtes pour les filtres et formulaires du back-office, bornées par la RLS. */
type Opt = { id: string; name: string };
export const listRegions = (s: Session) => withUser(s, (tx) => tx<Opt[]>`select id, name from regions where organization_id = ${s.orgId} order by name`);
export const listAgencies = (s: Session) => withUser(s, (tx) => tx<(Opt & { regionId: string })[]>`select id, name, region_id "regionId" from agencies where organization_id = ${s.orgId} order by name`);
export const listCostCenters = (s: Session) => withUser(s, (tx) => tx<Opt[]>`select id, code || ' — ' || name name from cost_centers where organization_id = ${s.orgId} order by code`);
export const listCategoryOptions = (s: Session) => withUser(s, (tx) => tx<Opt[]>`select c.id, case when p.name is null then c.name else p.name || ' / ' || c.name end name from categories c left join categories p on p.id = c.parent_id where c.organization_id = ${s.orgId} and c.is_active order by coalesce(p.position, c.position), p.id nulls first, c.position`);
export const listSuppliers = (s: Session) => withUser(s, (tx) => tx<Opt[]>`select id, name from suppliers where organization_id = ${s.orgId} and is_active order by name`);
export const listWarehouses = (s: Session) => withUser(s, (tx) => tx<Opt[]>`select id, name from warehouses where organization_id = ${s.orgId} and is_active order by name`);
export const listProductOptions = (s: Session) => withUser(s, (tx) => tx<Opt[]>`select id, name from products where organization_id = ${s.orgId} and status <> 'archived' order by name`);
