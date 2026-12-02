/** Adresse de retour après connexion (?retour=…) : seulement une page du site, jamais un autre domaine. */
export function safeRedirect(value: unknown, fallback = "/compte") {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  // Pas de retour vers les pages de connexion elles-mêmes
  if (/^\/(connexion|inscription)(\/|\?|$)/.test(value)) return fallback;
  return value;
}

/** Messages des erreurs de connexion Google / Facebook renvoyées sur /connexion?error=… */
export function oauthErrorMessage(code: string | undefined) {
  if (!code) return null;
  switch (code) {
    case "account_not_linked":
      return "Un compte existe déjà avec cette adresse e-mail. Connectez-vous avec votre e-mail et votre mot de passe.";
    case "access_denied":
      return "Connexion annulée.";
    case "email_not_found":
      return "Ce compte ne nous a pas transmis d'adresse e-mail. Autorisez l'accès à votre e-mail ou inscrivez-vous par e-mail.";
    case "banned":
    case "BANNED_USER":
      return "Ce compte est suspendu. Contactez-nous si vous pensez qu'il s'agit d'une erreur.";
    default:
      return "La connexion n'a pas abouti. Réessayez dans un instant.";
  }
}
