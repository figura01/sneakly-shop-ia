import "server-only";
import Stripe from "stripe";

// Client Stripe, créé à la première utilisation : sans STRIPE_SECRET_KEY (CI, build Docker, poste
// sans clé), le site fonctionne et seul le paiement répond « non disponible ».
// Clés de test (sk_test_…) tant que la boutique n'est pas ouverte : aucun vrai paiement possible.
let client: Stripe | null = null;

export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key, { appInfo: { name: "Sneakly" } });
  return client;
}

export type { Stripe };
