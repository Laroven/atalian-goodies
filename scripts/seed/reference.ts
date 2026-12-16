/** Référentiel indispensable dans tous les environnements : permissions et rôles. Idempotent. */
import postgres from "postgres";
import { ALL_PERMISSIONS, PERMISSIONS, ROLES } from "../../src/domain/permissions.ts";

export async function seedReference(url: string) {
  const sql = postgres(url, { max: 1 });
  try {
    await sql.begin(async (tx) => {
      for (const k of ALL_PERMISSIONS) await tx`insert into permissions values (${k}, ${PERMISSIONS[k][0]}, ${PERMISSIONS[k][1]}) on conflict (key) do update set label = excluded.label, domain = excluded.domain`;
      for (const r of ROLES) {
        const [row] = await tx`insert into roles (key, name, description, side, is_admin) values (${r.key}, ${r.name}, ${r.description}, ${r.side}, ${r.isAdmin ?? false}) on conflict (key) do nothing returning id`;
        // Un rôle déjà présent a pu être ajusté en back-office : ses permissions ne sont pas écrasées.
        if (row) for (const p of r.permissions) await tx`insert into role_permissions values (${row.id}, ${p})`;
      }
    });
    console.log("→ référentiel : permissions et rôles");
  } finally { await sql.end(); }
}

/** Destinataires par défaut des notifications et lignes de réglages : communs à la démonstration et à une installation réelle. */
const RULES: [string, string[]][] = [["order.created", ["fanystyle_admin", "fanystyle_commercial"]], ["approval.required", ["communication"]], ["artwork.needed", ["fanystyle_graphisme", "fanystyle_admin"]], ["approval.approved", ["fanystyle_production", "fanystyle_graphisme"]], ["stock.alert", ["fanystyle_admin", "fanystyle_logistique"]], ["search.no_result", ["fanystyle_admin", "fanystyle_commercial"]], ["request.created", ["fanystyle_admin", "fanystyle_commercial"]]];
export async function organizationDefaults(tx: postgres.TransactionSql, org: string) {
  for (const [event, roles] of RULES) for (const r of roles) await tx`insert into notification_rules values (${org}, ${event}, ${r}) on conflict do nothing`;
  for (const k of ["orders", "billing", "search", "support"]) await tx`insert into site_settings (organization_id, key, value) values (${org}, ${k}, '{}') on conflict do nothing`;
}
