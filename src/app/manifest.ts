import type { MetadataRoute } from "next";

// Manifeste web : nom et icônes pour « Ajouter à l'écran d'accueil » (Android, Chrome).
// Icônes générées depuis public/brand/logo-min.svg (voir docs/brand/README.md).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sneakly Shop",
    short_name: "Sneakly",
    description: "Sneakers urbaines et chaussures de running.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#002F2F",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
