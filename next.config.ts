import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Traductions : configuration par requête dans src/i18n/request.ts, textes dans messages/*.json
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Serveur Node autonome pour l image Docker (voir Dockerfile)
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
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
