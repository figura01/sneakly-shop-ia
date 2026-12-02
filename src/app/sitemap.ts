import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { BASE } from "@/components/listing/ShoeListing";
import { terrains } from "@/lib/catalog";
import { emptyFilters, hrefFor } from "@/lib/listing";
import { absoluteUrl } from "@/lib/site";
import { prisma } from "@/server/db";
import { PRODUCTS_TAG } from "@/server/products";

// /sitemap.xml : pages indexables (accueil, liste running et ses pages par terrain, fiches produit en ligne,
// pages légales). Les pages privées (compte, panier, paiement, administration) n'y figurent pas.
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
  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl(BASE), changeFrequency: "daily", priority: 0.9 },
    ...terrains.map((t) => ({
      url: absoluteUrl(hrefFor(BASE, { ...emptyFilters, terrain: [t.slug] })),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...products.map((p) => ({ url: absoluteUrl(`/produit/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...["/mentions-legales", "/cgv", "/confidentialite"].map((path) => ({ url: absoluteUrl(path), changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
