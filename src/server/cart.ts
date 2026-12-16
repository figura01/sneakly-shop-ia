import "server-only";
import { connection } from "next/server";
import type { CartItemInfo } from "@/lib/cart";
import { formatSize, localized, type Currency } from "@/lib/catalog";
import { prisma } from "./db";

/** Nombre maximal d'articles différents vérifiés en une requête. */
export const MAX_CART_SKUS = 50;

/**
 * Prix, stock et libellés à jour des articles d'un panier.
 * Pas de cache : le stock affiché dans le panier doit être celui du moment.
 * Les SKU inconnus ou dont le produit n'est plus en ligne sont absents du résultat.
 * Noms du produit et du coloris dans la langue du site (français si la version anglaise est vide).
 */
export async function getCartItems(skus: string[], currency: Currency, locale = "fr"): Promise<CartItemInfo[]> {
  await connection();
  if (skus.length === 0) return [];
  const variants = await prisma.variant.findMany({
    where: { sku: { in: skus.slice(0, MAX_CART_SKUS) }, colorway: { product: { published: true } } },
    select: {
      sku: true,
      size: true,
      stock: true,
      colorway: {
        select: {
          code: true,
          name: true,
          nameEn: true,
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
          product: {
            select: { slug: true, name: true, nameEn: true, sizeSystem: true, prices: { where: { currency }, select: { amountCents: true } } },
          },
        },
      },
    },
  });
  return variants.map((v) => ({
    sku: v.sku,
    slug: v.colorway.product.slug,
    name: localized(locale, v.colorway.product.name, v.colorway.product.nameEn),
    colorway: localized(locale, v.colorway.name, v.colorway.nameEn),
    colorwayCode: v.colorway.code,
    size: v.size,
    sizeSystem: v.colorway.product.sizeSystem,
    sizeLabel: formatSize(v.colorway.product.sizeSystem, v.size),
    image: v.colorway.images[0]?.url ?? null,
    stock: v.stock,
    priceCents: v.colorway.product.prices[0]?.amountCents ?? null,
    currency,
  }));
}
