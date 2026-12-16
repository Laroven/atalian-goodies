import { z } from "zod";

/** Paramètres modifiables en back-office. Les valeurs par défaut sont provisoires (voir docs/DECISIONS_AND_ASSUMPTIONS.md). */
export const SETTINGS = {
  orders: z.object({
    mixedPolicy: z.enum(["split", "block"]).default("split"),
    reserveOn: z.enum(["order", "approval"]).default("order"),
    agencyScope: z.enum(["region", "all"]).default("region"),
    vatBp: z.number().int().min(0).max(10000).default(2000),
    showTtc: z.boolean().default(true),
  }),
  billing: z.object({
    scope: z.enum(["national", "region", "agency", "legal_entity", "cost_center", "order"]).default("region"),
    periodicity: z.enum(["order", "monthly", "custom"]).default("monthly"),
    billableFrom: z.enum(["placed", "shipped", "delivered"]).default("shipped"),
  }),
  search: z.object({
    retentionDays: z.number().int().min(7).max(1825).default(365),
    similarity: z.number().min(0.3).max(1).default(0.55),
    alertThreshold: z.number().int().min(1).max(100).default(1),
  }),
  support: z.object({
    email: z.string().max(200).default("support@exemple.invalid"),
    phone: z.string().max(60).default(""),
    hours: z.string().max(200).default(""),
  }),
} as const;
export type SettingKey = keyof typeof SETTINGS;
export type Settings = { [K in SettingKey]: z.infer<(typeof SETTINGS)[K]> };
export const parseSetting = <K extends SettingKey>(key: K, value: unknown) => SETTINGS[key].parse(value ?? {}) as Settings[K];
