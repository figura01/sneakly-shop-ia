import type { CartItemInfo } from "./cart";
import type { Currency } from "./catalog";

// Échanges entre le panier (navigateur) et POST /api/commande.
// Le navigateur n'envoie que des SKU et des quantités : prix, stock et libellés sont relus en base.

export type CheckoutRequest = {
  currency: Currency;
  items: { sku: string; quantity: number }[];
  /** Total affiché dans le panier : s'il ne correspond plus au total recalculé, on prévient le client. */
  expectedTotalCents?: number;
  /**
   * Commande précédente restée en attente (client revenu de Stripe avec le bouton « Précédent » du
   * navigateur) : elle est annulée d'abord, pour que sa réservation ne bloque pas le stock.
   */
  replaceOrderId?: string;
  /** Langue du site (« fr », « en ») : formulaire Stripe et pages de retour dans la même langue. */
  locale?: string;
};

export type CheckoutResponse =
  // Session Stripe créée : le navigateur part sur la page de paiement (/paiement du site, ou Stripe en repli)
  | { status: "ok"; url: string; orderId: string }
  // Stock ou prix changés depuis l'affichage du panier : état à jour des articles, pour le corriger
  | { status: "changed"; items: CartItemInfo[] }
  | { status: "error"; error: string };

/** Durée de la session de paiement Stripe, et donc de la réservation du stock (Stripe exige au moins 30 min). */
export const CHECKOUT_TTL_MINUTES = 35;

/** Numéro de commande affiché au client : « SNK-001042 ». */
export const formatOrderNumber = (n: number) => `SNK-${String(n).padStart(6, "0")}`;

/** Clé sessionStorage de la dernière commande envoyée vers Stripe (voir replaceOrderId). */
export const PENDING_ORDER_KEY = "sneakly-pending-order";

export const isOrderId = (id: string) => /^[a-z0-9]{20,40}$/.test(id);

/** Pays livrés (adresse demandée au paiement Stripe, et liste affichée dans les CGV). */
export const SHIPPING_COUNTRIES = ["FR", "BE", "LU", "MC", "CH", "DE", "NL", "AT", "ES", "IT", "PT", "IE", "GB"] as const;
