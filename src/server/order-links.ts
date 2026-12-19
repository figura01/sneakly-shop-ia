import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { AppLocale } from "@/i18n/routing";
import { isOrderId } from "@/lib/checkout";
import { absoluteUrl } from "@/lib/site";

// ---------------------------------------------------------------------------
// Lien de suivi envoyé par e-mail : /suivi/<id de commande>.<signature>.
// Il ouvre la page de suivi et la facture sans connexion (commandes invitées comprises), comme un lien
// « suivre ma commande » de transporteur. La signature (HMAC-SHA256 de l'id, clé dérivée de
// BETTER_AUTH_SECRET) empêche de deviner le lien d'une autre commande.
// ---------------------------------------------------------------------------

function key() {
  const secret = process.env.BETTER_AUTH_SECRET || (process.env.NODE_ENV === "production" ? null : "dev-only-order-links");
  return secret ? createHmac("sha256", secret).update("sneakly/order-tracking-link").digest() : null;
}

const sign = (orderId: string, k: Buffer) => createHmac("sha256", k).update(orderId).digest("base64url").slice(0, 32);

/** Jeton du lien de suivi, ou null si aucune clé n'est configurée (lien alors omis des e-mails). */
export function orderTrackingToken(orderId: string) {
  const k = key();
  return k ? `${orderId}.${sign(orderId, k)}` : null;
}

/** Adresse absolue de la page de suivi d'une commande (/en/suivi/… pour une commande en anglais), ou null. */
export function orderTrackingUrl(orderId: string, locale: AppLocale = "fr") {
  const token = orderTrackingToken(orderId);
  return token ? absoluteUrl(`${locale === "fr" ? "" : `/${locale}`}/suivi/${token}`) : null;
}

/** Id de la commande si le jeton est authentique, sinon null. */
export function verifyOrderTrackingToken(token: string) {
  const k = key();
  const [orderId, signature, ...rest] = token.split(".");
  if (!k || rest.length || !orderId || !signature || !isOrderId(orderId)) return null;
  const expected = Buffer.from(sign(orderId, k));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected) ? orderId : null;
}
