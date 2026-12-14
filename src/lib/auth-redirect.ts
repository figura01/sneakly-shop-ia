/**
 * Adresse de retour après connexion (?retour=…) : seulement une page du site, jamais un autre domaine.
 * C'est un chemin complet, préfixe de langue compris (« /en/compte »).
 */
export function safeRedirect(value: unknown, fallback = "/compte") {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  // Pas de retour vers les pages de connexion elles-mêmes
  if (/^(\/en)?\/(connexion|inscription)(\/|\?|$)/.test(value)) return fallback;
  return value;
}

/** Clé du message (espace « auth.oauthError ») d'une erreur de connexion Google / Facebook renvoyée sur /connexion?error=… */
export function oauthErrorKey(code: string | undefined) {
  if (!code) return null;
  switch (code) {
    case "account_not_linked":
    case "access_denied":
    case "email_not_found":
      return code;
    case "banned":
    case "BANNED_USER":
      return "banned";
    default:
      return "default";
  }
}
