import "server-only";
import postgres from "postgres";
import { env } from "./env";

const options = {
  max: 10,
  idle_timeout: 30,
  onnotice: () => {},
  // int8 (sommes, compteurs) → number : les montants restent très en deçà de 2^53.
  types: { bigint: { to: 20, from: [20], parse: (v: string) => Number(v), serialize: (v: number) => String(v) } },
};
const connect = (url: string) => postgres(url, options);
type Client = ReturnType<typeof connect>;
export type Tx = Parameters<Parameters<Client["begin"]>[1]>[0];
/** Identité minimale transmise à la base pour l'application des politiques RLS. */
export type Actor = { userId: string; orgId: string };

const store = globalThis as unknown as { __db?: { user: Client; service: Client } };
const pools = () => (store.__db ??= { user: connect(env().DATABASE_URL_USER), service: connect(env().DATABASE_URL_SERVICE) });

/** Requêtes au nom d'un utilisateur : rôle app_user, RLS active. À utiliser par défaut. */
export async function withUser<T>(actor: Actor, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return (await pools().user.begin(async (tx) => {
    await tx`select set_config('app.user_id', ${actor.userId}, true), set_config('app.org_id', ${actor.orgId}, true)`;
    return fn(tx);
  })) as T;
}
/**
 * Requêtes privilégiées (contourne la RLS). Réservé à src/server/services et src/server/auth,
 * APRÈS contrôle explicite des permissions, et toujours filtré par organisation.
 */
export async function withService<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return (await pools().service.begin(fn)) as T;
}
export const closePools = async () => {
  if (store.__db) await Promise.all([store.__db.user.end(), store.__db.service.end()]);
  store.__db = undefined;
};
