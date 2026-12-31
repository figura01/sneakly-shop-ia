/**
 * Adresse de retour après connexion (?retour=…) : seulement une page du site, jamais un autre domaine.
 * C'est un chemin complet, préfixe de langue compris (« /en/compte »).
 */
export function safeRedirect(value: unknown, fallback = "/compte") {
  // Les navigateurs suppriment tabulations et retours à la ligne (« /\t/site » devient « //site », un autre
  // domaine) et lisent « \ » comme « / » : refusés d'emblée
  if (typeof value !== "string" || !value.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(value)) return fallback;
  // Puis lecture de l'adresse comme le ferait le navigateur : elle doit rester sur le site
  const base = "http://site.invalid";
  if (!URL.canParse(value, base)) return fallback;
  const url = new URL(value, base);
  if (url.origin !== base || url.pathname.startsWith("//")) return fallback;
  // Pas de retour vers les pages de connexion elles-mêmes
  if (/^(\/en)?\/(connexion|inscription)(\/|$)/.test(url.pathname)) return fallback;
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
