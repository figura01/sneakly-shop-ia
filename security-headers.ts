// En-têtes de sécurité envoyés sur toutes les réponses (voir next.config.ts).

const dev = process.env.NODE_ENV === "development";

const csp = (directives: Record<string, string[]>) =>
  Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(" "))
    .join("; ");

// Appliquée : n'empêche aucun script ni aucune image, donc sans risque pour le paiement.
const enforced = csp({
  "base-uri": ["'self'"],
  "object-src": ["'none'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"], // le site ne s'affiche pas dans le cadre d'un autre
});

// En observation : le navigateur signale les écarts dans sa console sans rien bloquer. À appliquer une fois un
// paiement réel (3D Secure compris) passé sans signalement. Domaines Stripe et Link :
// https://docs.stripe.com/security/guide#content-security-policy
// 'unsafe-inline' : les pages sont prérendues, Next.js ne peut pas y mettre un nonce par requête.
const observed = csp({
  "default-src": ["'self'"],
  "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : []), "https://js.stripe.com", "https://*.js.stripe.com", "https://checkout.stripe.com"],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "blob:", "https://res.cloudinary.com", "https://*.stripe.com", "https://*.link.com"],
  "font-src": ["'self'"],
  // api.cloudinary.com : envoi des photos depuis l'administration
  "connect-src": ["'self'", ...(dev ? ["ws:"] : []), "https://api.stripe.com", "https://checkout.stripe.com", "https://link.com", "https://*.link.com", "https://api.cloudinary.com"],
  "frame-src": ["'self'", "https://js.stripe.com", "https://*.js.stripe.com", "https://hooks.stripe.com", "https://checkout.stripe.com", "https://link.com", "https://*.link.com"],
  "object-src": ["'none'"],
});

export const securityHeaders = [
  { key: "Content-Security-Policy", value: enforced },
  { key: "Content-Security-Policy-Report-Only", value: observed },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Un an en HTTPS pour ce seul nom de domaine : les autres sites du serveur ne sont pas concernés.
  // Ignoré par les navigateurs en HTTP (local).
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];
