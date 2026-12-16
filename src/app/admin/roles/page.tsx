import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import { RoleForm } from "@/components/admin/role-form";
import { Badge, PageHeader } from "@/components/kit";
import { plural } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listRoles } from "@/server/services/users";
export const metadata: Metadata = { title: "Rôles et permissions" };
export default async function Page() {
  const s = await requireUser(["roles.manage", "users.manage"]), roles = await listRoles(s), editable = s.permissions.has("roles.manage");
  return <><PageHeader title="Rôles et permissions" intro={editable ? "Les droits internes Fanystyle ne peuvent pas être donnés à un rôle ATALIAN, et la validation des supports reste à ATALIAN. Vous ne pouvez pas modifier votre propre rôle." : "Consultation des droits associés à chaque rôle. Leur modification est assurée par Fanystyle."} /><div className="space-y-3">{roles.map((r) => <details key={r.id} className="panel group"><summary className="flex list-none items-center gap-4 p-5 [&::-webkit-details-marker]:hidden"><span className="flex-1"><span className="flex flex-wrap items-center gap-2.5"><strong className="font-heading font-bold">{r.name}</strong>{r.isAdmin && <Badge tone="brand">Double authentification en production</Badge>}</span><span className="block text-sm text-grey">{r.description} {plural(r.users, "utilisateur")}, {plural(r.permissions.length, "droit")}.</span></span><ChevronDown className="size-5 text-grey transition-transform group-open:rotate-180" /></summary><div className="border-t border-line p-5"><RoleForm role={r} editable={editable && r.key !== s.roleKey} /></div></details>)}</div></>;
}
