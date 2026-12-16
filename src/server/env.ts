import "server-only";
import { z } from "zod";

const schema = z.object({
  APP_ENV: z.enum(["development", "staging", "production"]).default("development"),
  APP_URL: z.url().default("http://localhost:3400"),
  APP_SECRET: z.string().min(40, "APP_SECRET doit contenir au moins 32 octets aléatoires en base64"),
  DATABASE_URL_USER: z.string().min(1),
  DATABASE_URL_SERVICE: z.string().min(1),
  STORAGE_DIR: z.string().default(".data/storage"),
  EMAIL_TRANSPORT: z.enum(["capture"]).default("capture"),
  MFA_REQUIRED: z.stringbool().default(false),
  SESSION_MAX_HOURS: z.coerce.number().min(1).max(72).default(12),
  SESSION_IDLE_MINUTES: z.coerce.number().min(5).max(720).default(60),
  TRUST_PROXY: z.stringbool().default(false),
}).refine(() => process.env.NODE_ENV !== "production" || !!process.env.APP_ENV, "APP_ENV doit être défini explicitement sur un serveur compilé : development, staging ou production");
let cached: z.infer<typeof schema> | undefined;
export const env = () => (cached ??= schema.parse(process.env));
export const isProduction = () => env().APP_ENV === "production";
/** En production la MFA administrateur ne peut pas être désactivée par configuration. */
export const mfaRequiredForAdmins = () => isProduction() || env().MFA_REQUIRED;
