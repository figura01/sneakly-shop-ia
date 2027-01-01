import { createHmac, timingSafeEqual } from "node:crypto";
import { isOrderId } from "@/lib/checkout";

// Cookie « commande » : commandes passées depuis ce navigateur, sous la forme id.signature~id.signature.
// La signature (HMAC) empêche d'y ajouter soi-même la commande d'un autre.

/** Plusieurs onglets peuvent payer en parallèle ; au-delà, les plus anciennes sont oubliées. */
const MAX_ORDERS = 5;

const sign = (orderId: string, secret: string) =>
  createHmac("sha256", secret).update(`sneakly/checkout-access:${orderId}`).digest("base64url");

/** Commandes dont la signature est valable, la plus récente en premier. */
export function readCheckoutTokens(cookie: string | undefined, secret: string): string[] {
  return (cookie ?? "").split("~", MAX_ORDERS).flatMap((token) => {
    const [orderId, signature, ...rest] = token.split(".");
    if (rest.length || !signature || !isOrderId(orderId)) return [];
    const given = Buffer.from(signature);
    const expected = Buffer.from(sign(orderId, secret));
    return given.length === expected.length && timingSafeEqual(given, expected) ? [orderId] : [];
  });
}

/** Nouvelle valeur du cookie, avec cette commande en tête. */
export function addCheckoutToken(cookie: string | undefined, orderId: string, secret: string) {
  const ids = [orderId, ...readCheckoutTokens(cookie, secret).filter((id) => id !== orderId)];
  return ids
    .slice(0, MAX_ORDERS)
    .map((id) => `${id}.${sign(id, secret)}`)
    .join("~");
}
