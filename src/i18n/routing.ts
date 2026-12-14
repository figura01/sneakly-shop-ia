import { defineRouting } from "next-intl/routing";

// Langues de la boutique. Le français reste sans préfixe (/running) pour garder les URL déjà
// référencées ; l'anglais vit sous /en (/en/running). Les chemins ne sont pas traduits.
export const routing = defineRouting({
  locales: ["fr", "en"],
  defaultLocale: "fr",
  localePrefix: "as-needed",
  // Pas de redirection automatique selon la langue du navigateur : /running est toujours en français,
  // /en/running toujours en anglais (prévisible pour les visiteurs et recommandé par Google).
  // Le sélecteur de langue du header et du pied de page fait le lien entre les deux.
  localeDetection: false,
  // La balise <link rel="alternate" hreflang> est posée par les pages elles-mêmes (voir lib/seo.ts)
  alternateLinks: false,
});

export type AppLocale = (typeof routing.locales)[number];

export const isLocale = (value: unknown): value is AppLocale =>
  typeof value === "string" && (routing.locales as readonly string[]).includes(value);
