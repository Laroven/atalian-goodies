import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { DomainError } from "@/domain/errors";
import type { Permission } from "@/domain/permissions";
import type { Session } from "./auth/accounts";
import "./zod-fr";
import { getSession } from "./auth/session";

export type Result<T = unknown> = { ok: true; data: T } | { ok: false; error: string; fields?: Record<string, string> };

export function toFailure(e: unknown): { ok: false; error: string } {
  if (e instanceof DomainError) return { ok: false, error: e.message };
  const pg = e as { code?: string; message?: string; constraint_name?: string };
  if (pg?.code === "P0001" && pg.message) return { ok: false, error: pg.message };
  if (pg?.code === "23505") return { ok: false, error: "Cette valeur existe déjà." };
  if (pg?.code === "23503") return { ok: false, error: "Élément utilisé ailleurs : suppression ou modification impossible." };
  if (pg?.code === "23514") return { ok: false, error: "Valeurs incohérentes : vérifiez la saisie." };
  if (pg?.code === "42501") return { ok: false, error: "Vous n'avez pas les droits nécessaires." };
  console.error("[action]", e);
  return { ok: false, error: "Une erreur est survenue. Réessayez ou contactez le support." };
}

/**
 * Enveloppe unique des Server Actions : session, permission, validation Zod, erreurs.
 * Toute mutation de l'application passe par ici (à l'exception des formulaires publics d'authentification).
 */
export function action<S extends z.ZodType, R>(permission: Permission | Permission[] | null, schema: S, run: (session: Session, input: z.output<S>) => Promise<R>) {
  return async (input: z.input<S>): Promise<Result<R>> => {
    try {
      const session = await getSession();
      if (!session) return { ok: false, error: "Votre session a expiré. Reconnectez-vous." };
      if (permission && ![permission].flat().some((p) => session.permissions.has(p))) return { ok: false, error: "Vous n'avez pas les droits nécessaires." };
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const fields = Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message]));
        return { ok: false, error: Object.keys(fields).length > 1 ? `${Object.keys(fields).length} champs sont à corriger.` : (parsed.error.issues[0]?.message ?? "Saisie invalide."), fields };
      }
      return { ok: true, data: await run(session, parsed.data) };
    } catch (e) {
      unstable_rethrow(e);
      return toFailure(e);
    }
  };
}
