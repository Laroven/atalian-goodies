/** Machine à états des lignes de commande. Le statut d'une commande est toujours déduit de ses lignes. */
export const STATUS = {
  received: { label: "Commande reçue", tone: "info" },
  pending_approval: { label: "En attente de validation communication", tone: "warn" },
  changes_requested: { label: "Modification demandée", tone: "warn" },
  validated: { label: "Validée", tone: "ok" },
  rejected: { label: "Refusée", tone: "bad" },
  sourcing: { label: "En approvisionnement", tone: "info" },
  preparing: { label: "En préparation", tone: "info" },
  in_production: { label: "En production", tone: "info" },
  ready: { label: "Prête à expédier", tone: "info" },
  partially_shipped: { label: "Expédiée partiellement", tone: "info" },
  shipped: { label: "Expédiée", tone: "ok" },
  delivered: { label: "Livrée", tone: "ok" },
  cancelled: { label: "Annulée", tone: "mute" },
} as const;
export type ItemStatus = keyof typeof STATUS;
export const ALL_STATUSES = Object.keys(STATUS) as ItemStatus[];

/** Transitions manuelles de production. Validation et expédition passent par leurs services dédiés. */
const MANUAL: Partial<Record<ItemStatus, ItemStatus[]>> = {
  received: ["sourcing", "preparing", "in_production", "cancelled"],
  validated: ["sourcing", "preparing", "in_production", "cancelled"],
  sourcing: ["preparing", "in_production", "ready", "cancelled"],
  preparing: ["in_production", "ready", "cancelled"],
  in_production: ["ready", "cancelled"],
  ready: ["cancelled"],
  pending_approval: ["cancelled"],
  changes_requested: ["cancelled"],
};
export const nextStatuses = (from: ItemStatus): ItemStatus[] => MANUAL[from] ?? [];
export const canTransition = (from: ItemStatus, to: ItemStatus) => nextStatuses(from).includes(to);

/** Correction d'une erreur de saisie : une seule étape en arrière, avec motif, tant que rien n'est expédié. */
export function previousStatus(from: ItemStatus, requiresApproval: boolean): ItemStatus | null {
  if (from === "ready" || from === "in_production") return "preparing";
  if (from === "preparing" || from === "sourcing") return requiresApproval ? "validated" : "received";
  return null;
}
/** Étapes proposées pour traiter d'un geste toutes les lignes concernées d'une commande. */
export const BULK_STEPS: { to: ItemStatus; from: ItemStatus[]; label: string }[] = [
  { to: "preparing", from: ["received", "validated", "sourcing"], label: "en préparation" },
  { to: "ready", from: ["preparing", "in_production"], label: "prêts à expédier" },
];

export const isClosed = (s: ItemStatus) => s === "rejected" || s === "cancelled";
export const isShippable = (s: ItemStatus) => s === "ready" || s === "partially_shipped";
export const awaitsApproval = (s: ItemStatus) => s === "pending_approval" || s === "changes_requested";
/** L'utilisateur peut encore annuler tant que rien n'est engagé. */
export const isCancellableByUser = (s: ItemStatus) => ["received", "pending_approval", "changes_requested", "validated"].includes(s);
export const PRODUCTION_STARTED: ItemStatus[] = ["sourcing", "preparing", "in_production", "ready", "partially_shipped", "shipped", "delivered"];

const RANK: ItemStatus[] = ["received", "validated", "sourcing", "preparing", "in_production", "ready"];

export function deriveOrderStatus(items: ItemStatus[]): ItemStatus {
  const active = items.filter((s) => !isClosed(s));
  if (!active.length) return items.length && items.every((s) => s === "rejected") ? "rejected" : "cancelled";
  if (active.includes("changes_requested")) return "changes_requested";
  if (active.includes("pending_approval")) return "pending_approval";
  if (active.every((s) => s === "delivered")) return "delivered";
  if (active.every((s) => s === "shipped" || s === "delivered")) return "shipped";
  if (active.some((s) => ["partially_shipped", "shipped", "delivered"].includes(s))) return "partially_shipped";
  const ranks = active.map((s) => RANK.indexOf(s));
  const min = Math.min(...ranks);
  return min <= 1 && Math.max(...ranks) > 1 ? "preparing" : RANK[min]!;
}

/** En politique « block », aucune ligne n'avance tant qu'une validation est en suspens. */
export const blockedByApproval = (policy: "split" | "block", items: ItemStatus[]) => policy === "block" && items.some(awaitsApproval);
