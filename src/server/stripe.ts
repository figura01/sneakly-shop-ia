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

/**
 * Clé publique Stripe (pk_test_…), lue au moment de la requête et transmise au navigateur par la page
 * /paiement. Pas de `process.env.NEXT_PUBLIC_…` écrit en dur : Next.js figerait sa valeur au build
 * (image Docker construite en CI, sans la clé). Les deux noms sont acceptés.
 */
export function getStripePublishableKey(): string | null {
  return readEnv("STRIPE_PUBLISHABLE_KEY") || readEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY") || null;
}

function readEnv(name: string) {
  return process.env[name]?.trim();
}
