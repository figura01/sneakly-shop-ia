import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isTestTrackingCode, TEST_CARRIER, type TrackingEvent } from "@/lib/tracking";

// ---------------------------------------------------------------------------
// Suivi de colis avec EasyPost (https://docs.easypost.com/docs/trackers), par l'API REST.
//   EASYPOST_API_KEY        : clé API (EZTK… en mode test, EZAK… en production)
//   EASYPOST_WEBHOOK_SECRET : secret du webhook déclaré chez EasyPost (signature HMAC des événements)
// Un « tracker » suit un numéro de colis ; chaque changement arrive en webhook (tracker.updated)
// et peut aussi être relu à la demande (bouton « Actualiser » de l'administration).
// ---------------------------------------------------------------------------

const API_URL = () => (process.env.EASYPOST_API_URL || "https://api.easypost.com/v2").replace(/\/+$/, "");

export const isEasyPostConfigured = () => Boolean(process.env.EASYPOST_API_KEY);
/** Clé de test : active la simulation (numéros EZ…) dans l'administration. */
export const isEasyPostTestMode = () => (process.env.EASYPOST_API_KEY ?? "").startsWith("EZTK");

export type Tracker = {
  id: string;
  mode?: string;
  tracking_code: string;
  carrier?: string | null;
  status: string;
  status_detail?: string | null;
  public_url?: string | null;
  est_delivery_date?: string | null;
  tracking_details?: {
    message?: string | null;
    description?: string | null;
    status?: string | null;
    datetime?: string | null;
    tracking_location?: { city?: string | null; state?: string | null; country?: string | null; zip?: string | null } | null;
  }[];
};

async function call(path: string, init?: RequestInit): Promise<Tracker> {
  const key = process.env.EASYPOST_API_KEY;
  if (!key) throw new Error("EASYPOST_API_KEY manquant");
  const res = await fetch(`${API_URL()}${path}`, {
    ...init,
    headers: { Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}`, "Content-Type": "application/json", Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as (Tracker & { error?: { message?: string } }) | null;
  if (!res.ok || !json?.id) throw new Error(`EasyPost ${res.status} : ${json?.error?.message ?? "réponse inattendue"}`);
  return json;
}

/**
 * Crée le suivi d'un numéro de colis. EasyPost renvoie le tracker existant si le même numéro est déjà suivi.
 * Le transporteur est déduit du numéro par EasyPost, sauf pour les numéros de test (USPS).
 */
export function createTracker(trackingCode: string) {
  const tracker: Record<string, string> = { tracking_code: trackingCode };
  if (isTestTrackingCode(trackingCode)) tracker.carrier = TEST_CARRIER;
  return call("/trackers", { method: "POST", body: JSON.stringify({ tracker }) });
}

export function getTracker(id: string) {
  return call(`/trackers/${encodeURIComponent(id)}`);
}

/** Étapes du tracker, au format stocké (la plus récente en premier). */
export function trackerEvents(t: Tracker): TrackingEvent[] {
  return (t.tracking_details ?? [])
    .filter((d) => d.datetime)
    .map((d) => {
      const l = d.tracking_location;
      const location = l ? [l.city, l.zip, l.country].filter(Boolean).join(", ") || null : null;
      return { status: d.status ?? "unknown", message: d.message || d.description || "", datetime: new Date(d.datetime!).toISOString(), location };
    })
    .sort((a, b) => b.datetime.localeCompare(a.datetime));
}

/**
 * Vérifie la signature d'un webhook EasyPost (en-tête X-Hmac-Signature : « hmac-sha256-hex=… », HMAC-SHA256
 * du corps brut avec le secret du webhook). Même calcul que validateWebhook() de la bibliothèque officielle,
 * y compris sa correction des poids entiers (« "weight": 1 » signé « 1.0 »).
 */
export function verifyWebhook(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const body = rawBody.replace(/("weight":\s*)(\d+)(\s*)(?=,|\})/g, "$1$2.0");
  const expected = `hmac-sha256-hex=${createHmac("sha256", Buffer.from(secret.normalize("NFKD"), "utf8")).update(body, "utf8").digest("hex")}`;
  const a = Buffer.from(signature.trim().toLowerCase(), "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
