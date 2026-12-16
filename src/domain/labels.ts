export const PRODUCT_STATUS: Record<string, { label: string; tone: string }> = {
  draft: { label: "Brouillon", tone: "mute" },
  pending_review: { label: "En attente de vérification", tone: "warn" },
  approved: { label: "Validé", tone: "ok" },
  rejected: { label: "Refusé", tone: "bad" },
  archived: { label: "Archivé", tone: "mute" },
};
export const SUPPLY_MODE: Record<string, string> = {
  stock: "Stock permanent",
  stock_reserved: "Stock réservé ATALIAN",
  made_to_order: "Fabrication à la commande",
  supplier: "Approvisionnement fournisseur",
  preorder: "Précommande",
};
export const STOCKED = ["stock", "stock_reserved"];
export const BILLING_STATUS: Record<string, { label: string; tone: string }> = {
  not_yet: { label: "Pas encore facturable", tone: "mute" },
  to_bill: { label: "À facturer", tone: "warn" },
  in_batch: { label: "Dans un regroupement", tone: "info" },
  invoiced: { label: "Facturée", tone: "ok" },
  not_billable: { label: "Non facturable", tone: "mute" },
};
export const BATCH_STATUS: Record<string, { label: string; tone: string }> = {
  draft: { label: "Brouillon", tone: "mute" },
  validated: { label: "Validé", tone: "info" },
  exported: { label: "Exporté", tone: "info" },
  invoiced: { label: "Facturé", tone: "ok" },
  cancelled: { label: "Annulé", tone: "mute" },
};
export const BILLING_SCOPE: Record<string, string> = {
  national: "Centralisé national",
  region: "Par région",
  agency: "Par agence",
  legal_entity: "Par entité juridique",
  cost_center: "Par centre de coût",
  order: "Par commande",
};
export const REQUEST_STATUS: Record<string, { label: string; tone: string }> = {
  new: { label: "Nouvelle", tone: "warn" },
  analysis: { label: "En cours d'analyse", tone: "info" },
  sourcing: { label: "En recherche fournisseur", tone: "info" },
  accepted: { label: "Acceptée", tone: "ok" },
  added: { label: "Ajoutée au catalogue", tone: "ok" },
  refused: { label: "Refusée", tone: "bad" },
  archived: { label: "Archivée", tone: "mute" },
};
export const GAP_STATUS: Record<string, { label: string; tone: string }> = {
  new: { label: "Nouvelle", tone: "warn" },
  in_progress: { label: "En cours", tone: "info" },
  resolved: { label: "Résolue", tone: "ok" },
  ignored: { label: "Ignorée", tone: "mute" },
};
export const REPLENISHMENT_STATUS: Record<string, { label: string; tone: string }> = {
  draft: { label: "Brouillon", tone: "mute" },
  ordered: { label: "Commandé", tone: "info" },
  partially_received: { label: "Reçu partiellement", tone: "warn" },
  received: { label: "Reçu", tone: "ok" },
  cancelled: { label: "Annulé", tone: "mute" },
};
export const MOVEMENT: Record<string, string> = {
  receipt: "Entrée",
  issue: "Sortie",
  reserve: "Réservation",
  release: "Libération",
  adjustment: "Ajustement",
  count: "Inventaire",
  return: "Retour",
};
export const APPROVAL_ACTION: Record<string, string> = {
  submitted: "Demande soumise",
  resubmitted: "Nouvelle version soumise",
  approved: "Visuel approuvé",
  rejected: "Demande refusée",
  changes_requested: "Modification demandée",
  cancelled: "Demande close par l'annulation",
  invalidated: "Approbation précédente annulée",
};
export const USER_STATUS: Record<string, { label: string; tone: string }> = {
  invited: { label: "Invité", tone: "warn" },
  active: { label: "Actif", tone: "ok" },
  disabled: { label: "Désactivé", tone: "mute" },
};
export const EVENTS: Record<string, string> = {
  "order.created": "Nouvelle commande",
  "order.status": "Changement de statut de commande",
  "order.shipped": "Expédition",
  "artwork.needed": "Visuel à composer",
  "approval.required": "Validation requise",
  "approval.approved": "Visuel accepté",
  "approval.rejected": "Demande refusée",
  "approval.changes_requested": "Modification demandée",
  "stock.alert": "Alerte de stock",
  "search.no_result": "Recherche sans résultat",
  "request.created": "Nouvelle demande produit",
  "request.updated": "Suivi de demande produit",
};
export const APPROVAL_STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "À valider", tone: "warn" },
  changes_requested: { label: "Modification demandée", tone: "info" },
  approved: { label: "Validé", tone: "ok" },
  rejected: { label: "Refusé", tone: "bad" },
  cancelled: { label: "Annulé", tone: "mute" },
};
export const DOCUMENT_KIND: Record<string, string> = { technical: "Fiche technique", rse_evidence: "Justificatif RSE", bat: "BAT validé", certificate: "Certificat" };
