import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { absoluteUrl } from "@/lib/site";

// /robots.txt : tout est ouvert sauf les pages privées ou sans intérêt pour les moteurs de recherche
// (elles portent aussi une balise noindex).
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection(); // SITE_URL lu à l'exécution
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api/",
        ...["", "/en"].flatMap((p) => [`${p}/compte`, `${p}/panier`, `${p}/paiement`, `${p}/commande/`, `${p}/connexion`, `${p}/inscription`, `${p}/suivi/`]),
      ],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
