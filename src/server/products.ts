import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import type { Prisma, ProductType } from "@/generated/prisma/client";
import {
  type Activity,
  DEFAULT_CURRENCY,
  type Currency,
  localized,
  photoAlt,
  type ProductSummary,
} from "@/lib/catalog";
import { kindOf, type AccessoryItem } from "@/lib/accessories";
import type { ListingItem } from "@/lib/listing";
import { buildSearchDoc, colorwayWords, type SearchColorway, type SearchEntry } from "@/lib/search";
import { prisma } from "./db";

// Couche d'accès aux données produit : les pages et Server Actions passent par ici, jamais par Prisma directement.
//
// Les lectures commencent par `connection()` : la base n'est pas joignable pendant `next build`
// (image Docker), donc rien n'est lu au prérendu. Le résultat est ensuite mis en cache quelques
// minutes (« use cache ») et peut être invalidé avec revalidateTag("products").
//
// Langue : les textes saisis (nom, description, coloris) existent en français et, en
// option, en anglais (colonnes …En). Les fonctions reçoivent la langue du site et renvoient le bon texte
// (le français quand l'anglais est vide) : les composants n'ont pas à choisir.
// Le texte alternatif des photos est calculé ici à partir des noms actuels (photoAlt), pas lu en base.

const DEFAULT_LOCALE = "fr";

export const PRODUCTS_TAG = "products";

const imageSelect = { orderBy: { position: "asc" }, take: 1, select: { url: true } } as const;

type Named = { name: string; nameEn: string | null };

/** Photo principale d'un coloris, avec son texte alternatif dans la langue du site. */
const mainImage = (product: Named, colorway: (Named & { images: { url: string }[] }) | undefined, locale: string) => {
  const image = colorway?.images[0];
  if (!colorway || !image) return null;
  return {
    url: image.url,
    alt: photoAlt(locale, localized(locale, product.name, product.nameEn), localized(locale, colorway.name, colorway.nameEn)),
  };
};

const summarySelect = (currency: Currency) =>
  ({
    slug: true,
    name: true,
    nameEn: true,
    activity: true,
    gender: true,
    terrain: true,
    cushion: true,
    badge: true,
    prices: { where: { currency }, select: { amountCents: true, compareAtCents: true } },
    colorways: {
      orderBy: { position: "asc" },
      select: {
        name: true,
        nameEn: true,
        upperColor: true,
        logoColor: true,
        images: imageSelect,
      },
    },
  }) satisfies Prisma.ProductSelect;

type SummaryRow = Prisma.ProductGetPayload<{ select: ReturnType<typeof summarySelect> }>;

function toSummary(p: SummaryRow, currency: Currency, locale: string): ProductSummary {
  const [main] = p.colorways;
  const [price] = p.prices;
  return {
    slug: p.slug,
    name: localized(locale, p.name, p.nameEn),
    activity: p.activity,
    gender: p.gender,
    terrain: p.terrain,
    cushion: p.cushion,
    colorCount: p.colorways.length,
    badge: p.badge,
    price: price ? { cents: price.amountCents, compareAtCents: price.compareAtCents, currency } : null,
    upperColor: main?.upperColor ?? "#DCE6E2",
    logoColor: main?.logoColor ?? "#046380",
    image: mainImage(p, main, locale),
  };
}

async function findBestSellers(currency: Currency, locale: string, limit: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(PRODUCTS_TAG);
  const rows = await prisma.product.findMany({
    where: { published: true, bestSeller: true },
    orderBy: [{ releasedAt: "desc" }, { name: "asc" }],
    take: limit,
    select: summarySelect(currency),
  });
  return rows.map((p) => toSummary(p, currency, locale));
}

export async function getBestSellers({ currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE, limit = 12 } = {}) {
  await connection();
  return findBestSellers(currency, locale, limit);
}

// --- Page liste des chaussures (/running) ---
//
// Périmètre : chaussures publiées des univers Running et Trail. Il est lu en une requête mise en cache,
// puis filtré et trié en mémoire (src/lib/listing.ts) : c'est ce qui permet d'afficher le nombre de
// résultats de chaque option de filtre. Suffisant pour quelques centaines de modèles ; au-delà,
// passer les filtres dans le `where` et paginer.

const listingSelect = (currency: Currency) =>
  ({
    ...summarySelect(currency),
    bestSeller: true,
    releasedAt: true,
    colorways: {
      orderBy: { position: "asc" },
      select: {
        name: true,
        nameEn: true,
        upperColor: true,
        logoColor: true,
        images: imageSelect,
        variants: { where: { stock: { gt: 0 } }, select: { size: true } },
      },
    },
  }) satisfies Prisma.ProductSelect;

export type ShoeListItem = ListingItem & { summary: ProductSummary };

async function findRunningShoes(currency: Currency, locale: string): Promise<ShoeListItem[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PRODUCTS_TAG);
  const rows = await prisma.product.findMany({
    where: { published: true, type: "SHOES", activity: { in: ["RUNNING", "TRAIL"] } },
    select: listingSelect(currency),
  });
  return rows.map((p) => ({
    summary: toSummary(p, currency, locale),
    name: localized(locale, p.name, p.nameEn),
    terrain: p.terrain,
    cushion: p.cushion,
    gender: p.gender,
    priceCents: p.prices[0]?.amountCents ?? null,
    sizes: [...new Set(p.colorways.flatMap((c) => c.variants.map((v) => v.size)))],
    bestSeller: p.bestSeller,
    releasedAt: p.releasedAt.getTime(),
  }));
}

/** Toutes les chaussures running et trail, avec de quoi les filtrer (terrain, amorti, tailles en stock, prix). */
export async function getRunningShoes({ currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE } = {}) {
  await connection();
  return findRunningShoes(currency, locale);
}

// --- Page Accessoires (/accessoires) ---
//
// Vêtements et accessoires publiés, tous univers confondus, filtrés en mémoire comme les chaussures
// (src/lib/accessories.ts).

export type AccessoryListItem = AccessoryItem & { summary: ProductSummary };

async function findAccessories(currency: Currency, locale: string): Promise<AccessoryListItem[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PRODUCTS_TAG);
  const rows = await prisma.product.findMany({
    where: { published: true, type: { in: ["APPAREL", "ACCESSORY"] } },
    select: { ...listingSelect(currency), type: true, sizeSystem: true },
  });
  return rows.map((p) => ({
    summary: toSummary(p, currency, locale),
    name: localized(locale, p.name, p.nameEn),
    kind: kindOf(p.type, p.sizeSystem),
    gender: p.gender,
    priceCents: p.prices[0]?.amountCents ?? null,
    sizes: [...new Set(p.colorways.flatMap((c) => c.variants.map((v) => v.size.toLowerCase())))],
    bestSeller: p.bestSeller,
    releasedAt: p.releasedAt.getTime(),
  }));
}

/** Vêtements et accessoires, avec de quoi les filtrer (rayon, genre, tailles en stock, prix). */
export async function getAccessories({ currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE } = {}) {
  await connection();
  return findAccessories(currency, locale);
}

// --- Recherche (/recherche et suggestions du header) ---
//
// Tous les produits publiés (chaussures running, trail, lifestyle, vêtements et accessoires), avec leur
// fiche de recherche déjà normalisée. Cherchés en mémoire par src/lib/search.ts.

export type SearchListItem = SearchEntry & { summary: ProductSummary; colorways: SearchColorway[] };

async function findSearchCatalog(currency: Currency, locale: string): Promise<SearchListItem[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(PRODUCTS_TAG);
  const rows = await prisma.product.findMany({
    where: { published: true },
    select: {
      ...summarySelect(currency),
      description: true,
      descriptionEn: true,
      type: true,
      sizeSystem: true,
      bestSeller: true,
      releasedAt: true,
      colorways: {
        orderBy: { position: "asc" },
        select: {
          code: true,
          name: true,
          nameEn: true,
          upperColor: true,
          logoColor: true,
          images: imageSelect,
        },
      },
    },
  });
  return rows.map((p) => {
    const rayon = p.type === "SHOES" ? "chaussures" : kindOf(p.type, p.sizeSystem);
    // Fiche de recherche bilingue : on retrouve un produit par son nom français ou anglais, quelle que soit la langue
    // (le nom dans la langue du site d'abord : c'est lui qui compte pour le bonus « le nom commence par la requête »)
    const name = localized(locale, p.name, p.nameEn);
    const colorwayNames = (c: { name: string; nameEn: string | null }) => [c.name, c.nameEn ?? ""];
    return {
      summary: toSummary(p, currency, locale),
      doc: buildSearchDoc({
        ...p,
        name: [...new Set([name, p.name, p.nameEn ?? name])].join(" "),
        description: [p.description, p.descriptionEn ?? ""].join(" "),
        rayon,
        colorways: p.colorways.flatMap(colorwayNames),
      }),
      colorways: p.colorways.map((c) => ({
        code: c.code,
        words: colorwayNames(c).flatMap(colorwayWords),
        upperColor: c.upperColor,
        logoColor: c.logoColor,
        image: mainImage(p, c, locale),
      })),
      rayon,
      name,
      priceCents: p.prices[0]?.amountCents ?? null,
      bestSeller: p.bestSeller,
      releasedAt: p.releasedAt.getTime(),
    };
  });
}

/** Catalogue complet prêt à être cherché (voir runSearch dans src/lib/search.ts). */
export async function getSearchCatalog({ currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE } = {}) {
  await connection();
  return findSearchCatalog(currency, locale);
}

async function findProductBySlug(slug: string, locale: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(PRODUCTS_TAG, `product:${slug}`);
  const product = await prisma.product.findFirst({
    where: { slug, published: true },
    include: {
      prices: true,
      colorways: {
        orderBy: { position: "asc" },
        include: {
          images: { orderBy: { position: "asc" }, select: { url: true } },
          variants: { orderBy: { position: "asc" }, select: { sku: true, size: true, stock: true } },
        },
      },
    },
  });
  if (!product) return null;
  // Textes dans la langue du site (nom, description, coloris, photos) ; les champs …En ne sortent pas d'ici
  const { nameEn, descriptionEn, colorways, ...rest } = product;
  const name = localized(locale, product.name, nameEn);
  return {
    ...rest,
    name,
    description: localized(locale, product.description, descriptionEn),
    colorways: colorways.map(({ nameEn: colourEn, images, ...c }) => {
      const colour = localized(locale, c.name, colourEn);
      return { ...c, name: colour, images: images.map(({ url }, i) => ({ url, alt: photoAlt(locale, name, colour, i) })) };
    }),
  };
}

/** Fiche produit complète (tous les coloris, tailles, stocks et prix), avec ses textes dans la langue demandée. */
export async function getProductBySlug(slug: string, { locale = DEFAULT_LOCALE } = {}) {
  await connection();
  return findProductBySlug(slug, locale);
}

// --- Fiche produit (/produit/[slug]) ---

async function findRelated(slug: string, activity: Activity, type: ProductType, currency: Currency, locale: string, limit: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(PRODUCTS_TAG);
  const rows = await prisma.product.findMany({
    where: { published: true, activity, slug: { not: slug } },
    orderBy: [{ bestSeller: "desc" }, { releasedAt: "desc" }, { name: "asc" }],
    take: limit * 3,
    select: { ...summarySelect(currency), type: true },
  });
  // Même type d'abord (des chaussures sous une chaussure), puis le reste de l'univers
  const sameTypeFirst = [...rows.filter((p) => p.type === type), ...rows.filter((p) => p.type !== type)];
  return sameTypeFirst.slice(0, limit).map((p) => toSummary(p, currency, locale));
}

/** « Vous aimerez aussi » : autres produits du même univers, même type et meilleures ventes d'abord. */
export async function getRelatedProducts(
  { slug, activity, type }: { slug: string; activity: Activity; type: ProductType },
  { currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE, limit = 8 } = {},
) {
  await connection();
  return findRelated(slug, activity, type, currency, locale, limit);
}
