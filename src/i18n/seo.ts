import type { Metadata } from "next";
import { getPathname } from "./navigation";
import { routing } from "./routing";

/**
 * Balises canonical et hreflang d'une page présente dans les deux langues.
 * `path` : chemin sans préfixe de langue, paramètres compris (« /running?terrain=trail »).
 * x-default pointe vers le français, langue par défaut du site.
 */
export function localeAlternates(path: string, locale: string): NonNullable<Metadata["alternates"]> {
  const href = (l: string) => getPathname({ href: path, locale: l });
  return {
    canonical: href(locale),
    languages: {
      ...Object.fromEntries(routing.locales.map((l) => [l, href(l)])),
      "x-default": href(routing.defaultLocale),
    },
  };
}
