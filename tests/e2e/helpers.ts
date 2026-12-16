import { expect, type Page } from "@playwright/test";
export const ROLES = ["collaborateur", "regional", "communication", "admin.atalian", "admin.fanystyle", "logistique.fanystyle", "facturation.fanystyle", "graphisme.fanystyle"] as const;
export type Role = (typeof ROLES)[number];
export const CLIENTS: Role[] = ["collaborateur", "regional", "communication", "admin.atalian"];
export const state = (r: Role) => `.data/e2e/${r}.json`;
export const toast = (p: Page, text: string | RegExp) => expect(p.locator("[data-sonner-toast]").filter({ hasText: text }).first()).toBeVisible();
/** Collecte erreurs console et exceptions : une page « verte » ne doit rien y écrire. */
export function watch(p: Page) { const out: string[] = []; p.on("console", (m) => { if (m.type() === "error") out.push(m.text()); }); p.on("pageerror", (e) => out.push(e.message)); return out; }
