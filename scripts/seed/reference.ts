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
