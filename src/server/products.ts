import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import {
  activityLabels,
  cushionLabels,
  DEFAULT_CURRENCY,
  genderLabels,
  terrainLabels,
  type Currency,
  type ProductSummary,
} from "@/lib/catalog";
import { prisma } from "./db";

// Couche d'accès aux données produit : les pages et Server Actions passent par ici, jamais par Prisma directement.
//
// Les lectures commencent par `connection()` : la base n'est pas joignable pendant `next build`
// (image Docker), donc rien n'est lu au prérendu. Le résultat est ensuite mis en cache quelques
// minutes (« use cache ») et peut être invalidé avec revalidateTag("products").

export const PRODUCTS_TAG = "products";

const summarySelect = (currency: Currency) =>
  ({
    slug: true,
    name: true,
    activity: true,
    gender: true,
    terrain: true,
    cushion: true,
    badge: true,
    prices: { where: { currency }, select: { amountCents: true, compareAtCents: true } },
    colorways: {
      orderBy: { position: "asc" },
      select: {
        upperColor: true,
        logoColor: true,
        images: { orderBy: { position: "asc" }, take: 1, select: { url: true, alt: true } },
      },
    },
  }) satisfies Prisma.ProductSelect;

type SummaryRow = Prisma.ProductGetPayload<{ select: ReturnType<typeof summarySelect> }>;

function toSummary(p: SummaryRow, currency: Currency): ProductSummary {
  const [main] = p.colorways;
  const [price] = p.prices;
  return {
    slug: p.slug,
    name: p.name,
    category: `${activityLabels[p.activity]} · ${genderLabels[p.gender]}`,
    terrain: p.terrain && terrainLabels[p.terrain],
    cushion: p.cushion && cushionLabels[p.cushion],
    colorCount: p.colorways.length,
    badge: p.badge,
    price: price ? { cents: price.amountCents, compareAtCents: price.compareAtCents, currency } : null,
    upperColor: main?.upperColor ?? "#DCE6E2",
    logoColor: main?.logoColor ?? "#046380",
    image: main?.images[0] ?? null,
  };
}

async function findBestSellers(currency: Currency, limit: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(PRODUCTS_TAG);
  const rows = await prisma.product.findMany({
    where: { published: true, bestSeller: true },
    orderBy: [{ releasedAt: "desc" }, { name: "asc" }],
    take: limit,
    select: summarySelect(currency),
  });
  return rows.map((p) => toSummary(p, currency));
}

export async function getBestSellers({ currency = DEFAULT_CURRENCY, limit = 12 } = {}) {
  await connection();
  return findBestSellers(currency, limit);
}

async function findProductBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(PRODUCTS_TAG, `product:${slug}`);
  return prisma.product.findFirst({
    where: { slug, published: true },
    include: {
      prices: true,
      colorways: {
        orderBy: { position: "asc" },
        include: {
          images: { orderBy: { position: "asc" } },
          variants: { orderBy: { createdAt: "asc" }, select: { sku: true, size: true, stock: true } },
        },
      },
    },
  });
}

/** Fiche produit complète (tous les coloris, tailles, stocks et prix). */
export async function getProductBySlug(slug: string) {
  await connection();
  return findProductBySlug(slug);
}
