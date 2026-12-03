// Suivi de colis (EasyPost) : libellés des statuts et forme des étapes stockées sur la commande.
// Partagé entre le serveur, l'administration et le compte client.

export type TrackingStatus =
  | "unknown"
  | "pre_transit"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "available_for_pickup"
  | "return_to_sender"
  | "failure"
  | "cancelled"
  | "error";

export const trackingStatusLabels: Record<TrackingStatus, string> = {
  unknown: "En attente d'information",
  pre_transit: "Étiquette créée",
  in_transit: "En transit",
  out_for_delivery: "En cours de livraison",
  delivered: "Livré",
  available_for_pickup: "Disponible en point retrait",
  return_to_sender: "Retour à l'expéditeur",
  failure: "Échec de livraison",
  cancelled: "Annulé",
  error: "Erreur de suivi",
};

export const trackingLabel = (status: string | null | undefined) =>
  status ? (trackingStatusLabels[status as TrackingStatus] ?? status) : null;

/** Statuts qui posent problème (affichés en rouge). */
export const trackingProblem = (status: string | null | undefined) =>
  status === "return_to_sender" || status === "failure" || status === "cancelled" || status === "error";

/** Une étape du suivi, telle que stockée dans Order.trackingEvents (la plus récente en premier). */
export type TrackingEvent = { status: string; message: string; datetime: string; location: string | null };

export function parseTrackingEvents(json: unknown): TrackingEvent[] {
  return Array.isArray(json) ? (json as TrackingEvent[]).filter((e) => e && typeof e.datetime === "string") : [];
}

/**
 * Numéros de test EasyPost : chacun renvoie un statut fixe. En mode test, l'administration les enchaîne
 * pour simuler le parcours d'un colis jusqu'à la livraison.
 */
export const TEST_TRACKING_STEPS = ["EZ1000000001", "EZ2000000002", "EZ3000000003", "EZ4000000004"] as const;
export const TEST_CARRIER = "USPS";
export const isTestTrackingCode = (code: string | null | undefined) => Boolean(code && /^EZ\d{10}$/.test(code));
