import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { securityHeaders } from "./security-headers";

// Traductions : configuration par requête dans src/i18n/request.ts, textes dans messages/*.json
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Serveur Node autonome pour l image Docker (voir Dockerfile)
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Liens de suivi : le jeton de l'adresse ne doit pas partir vers d'autres sites
      { source: "/:locale(en)?/suivi/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Import du catalogue (/admin/produits/import) : fichiers CSV / XML jusqu'à 5 Mo
    serverActions: { bodySizeLimit: "6mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
