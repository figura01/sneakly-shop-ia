import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { BASE } from "@/components/listing/ShoeListing";
import { accessoryHref, emptyAccessoryFilters, kindOptions } from "@/lib/accessories";
import { terrains } from "@/lib/catalog";
import { emptyFilters, hrefFor } from "@/lib/listing";
import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { absoluteUrl } from "@/lib/site";
import { prisma } from "@/server/db";
import { PRODUCTS_TAG } from "@/server/products";

// /sitemap.xml : pages indexables (accueil, liste running et ses pages par terrain,
// accessoires et leurs pages par rayon, fiches produit en ligne,
// pages légales). Les pages privées (compte, panier, paiement, administration) n'y figurent pas.
// Chaque page y figure dans les deux langues (/… et /en/…), avec ses liens hreflang vers l'autre.
// Les pages légales n'existent qu'en français : une seule entrée.
async function publishedProducts() {
  "use cache";
  cacheLife("hours");
  cacheTag(PRODUCTS_TAG);
  return prisma.product.findMany({
    where: { published: true, colorways: { some: { variants: { some: {} } } } },
    select: { slug: true, updatedAt: true },
    orderBy: { slug: "asc" },
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // à la demande : SITE_URL et base lus à l'exécution, pas au build
  const products = await publishedProducts();
  type Entry = Omit<MetadataRoute.Sitemap[number], "url" | "alternates"> & { path: string };
  const pages: Entry[] = [
    { path: "/", changeFrequency: "daily", priority: 1 },
    { path: BASE, changeFrequency: "daily", priority: 0.9 },
    ...terrains.map((t) => ({
      path: hrefFor(BASE, { ...emptyFilters, terrain: [t.slug] }),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    { path: accessoryHref(emptyAccessoryFilters), changeFrequency: "daily", priority: 0.8 },
    ...kindOptions.map((o) => ({
      path: accessoryHref({ ...emptyAccessoryFilters, type: [o.slug] }),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...products.map((p) => ({ path: `/produit/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
  const url = (path: string, locale: string) => absoluteUrl(getPathname({ href: path, locale }));
  return [
    ...pages.flatMap(({ path, ...rest }) =>
      routing.locales.map((locale) => ({
        ...rest,
        url: url(path, locale),
        alternates: { languages: Object.fromEntries(routing.locales.map((l) => [l, url(path, l)])) },
      })),
    ),
    ...["/mentions-legales", "/cgv", "/confidentialite"].map((path) => ({ url: absoluteUrl(path), changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
