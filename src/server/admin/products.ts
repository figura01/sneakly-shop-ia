import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { AdminProductRow, ProductListParams } from "@/lib/admin/products";
import { formatPrice, LOW_STOCK } from "@/lib/catalog";
import { prisma } from "../db";

// ---------------------------------------------------------------------------
// Lectures de l'administration des produits. Les pages appellent requireAdmin() AVANT ces fonctions.
// ---------------------------------------------------------------------------

function productWhere(p: ProductListParams): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};
  if (p.activity) where.activity = p.activity;
  if (p.type) where.type = p.type;
  if (p.published != null) where.published = p.published;
  if (p.stock) {
    const stock = p.stock === "OUT" ? { lte: 0 } : { gt: 0, lte: LOW_STOCK };
    where.colorways = { some: { variants: { some: { stock } } } };
  }
  if (p.q) {
    where.OR = [
      { name: { contains: p.q, mode: "insensitive" } },
      { nameEn: { contains: p.q, mode: "insensitive" } },
      { slug: { contains: p.q, mode: "insensitive" } },
      { colorways: { some: { variants: { some: { sku: { contains: p.q, mode: "insensitive" } } } } } },
    ];
  }
  return where;
}

/**
 * Ordre des produits filtrés pour le tri par prix (EUR) ou par stock total : Prisma ne sait pas trier
 * sur une somme ou sur une ligne précise d'une relation, on le fait en SQL sur les identifiants filtrés.
 */
async function idsSortedBy(sort: "prix" | "stock", dir: "asc" | "desc", ids: string[], skip: number, take: number) {
  if (ids.length === 0) return [];
  const direction = dir === "asc" ? "ASC" : "DESC";
  const rows =
    sort === "stock"
      ? await prisma.$queryRawUnsafe<{ id: string }[]>(
          `SELECT p.id FROM "Product" p
           LEFT JOIN "Colorway" c ON c."productId" = p.id
           LEFT JOIN "Variant" v ON v."colorwayId" = c.id
           WHERE p.id = ANY($1)
           GROUP BY p.id, p.name
           ORDER BY COALESCE(SUM(v.stock), 0) ${direction}, p.name ASC
           OFFSET $2 LIMIT $3`,
          ids,
          skip,
          take,
        )
      : await prisma.$queryRawUnsafe<{ id: string }[]>(
          `SELECT p.id FROM "Product" p
           LEFT JOIN "Price" pr ON pr."productId" = p.id AND pr.currency = 'EUR'
           WHERE p.id = ANY($1)
           ORDER BY pr."amountCents" ${direction} NULLS LAST, p.name ASC
           OFFSET $2 LIMIT $3`,
          ids,
          skip,
          take,
        );
  return rows.map((r) => r.id);
}

export type AdminProductPage = { rows: AdminProductRow[]; total: number; pageCount: number; page: number };

/** Liste paginée côté serveur : seuls les produits de la page demandée sont lus en détail. */
export async function listAdminProducts(p: ProductListParams): Promise<AdminProductPage> {
  const where = productWhere(p);
  const total = await prisma.product.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / p.perPage));
  const page = Math.min(p.page, pageCount);
  const skip = (page - 1) * p.perPage;

  let pageIds: string[] | null = null;
  if (p.sort === "prix" || p.sort === "stock") {
    const ids = (await prisma.product.findMany({ where, select: { id: true } })).map((x) => x.id);
    pageIds = await idsSortedBy(p.sort, p.dir, ids, skip, p.perPage);
  }

  const products = await prisma.product.findMany({
    where: pageIds ? { id: { in: pageIds } } : where,
    ...(pageIds
      ? {}
      : {
          orderBy: p.sort === "nom" ? [{ name: p.dir }] : [{ releasedAt: p.dir }, { name: "asc" as const }],
          skip,
          take: p.perPage,
        }),
    select: {
      id: true,
      slug: true,
      name: true,
      type: true,
      activity: true,
      published: true,
      releasedAt: true,
      prices: { where: { currency: "EUR" }, select: { amountCents: true } },
      colorways: {
        orderBy: { position: "asc" },
        select: {
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
          variants: { select: { stock: true } },
        },
      },
    },
  });
  if (pageIds) {
    const order = new Map(pageIds.map((id, i) => [id, i]));
    products.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  }

  return {
    total,
    pageCount,
    page,
    rows: products.map((x) => {
      const stocks = x.colorways.flatMap((c) => c.variants.map((v) => v.stock));
      const eur = x.prices[0]?.amountCents;
      return {
        id: x.id,
        slug: x.slug,
        name: x.name,
        type: x.type,
        activity: x.activity,
        image: x.colorways.find((c) => c.images.length)?.images[0].url ?? null,
        colorways: x.colorways.length,
        sizes: stocks.length,
        stock: stocks.reduce((n, s) => n + Math.max(0, s), 0),
        outOfStock: stocks.filter((s) => s <= 0).length,
        lowStock: stocks.filter((s) => s > 0 && s <= LOW_STOCK).length,
        price: eur != null ? formatPrice(eur, "EUR") : null,
        published: x.published,
        releasedAt: x.releasedAt.toISOString(),
      };
    }),
  };
}

/** Fiche produit de l'administration : infos, prix, coloris et tailles avec leur stock. */
export async function getAdminProduct(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      prices: true,
      colorways: {
        orderBy: { position: "asc" },
        include: {
          images: { orderBy: [{ position: "asc" }, { id: "asc" }], select: { id: true, url: true, alt: true } },
          variants: { orderBy: { position: "asc" }, select: { id: true, sku: true, size: true, stock: true } },
        },
      },
    },
  });
  if (!product) return null;
  // Exemplaires réservés par des commandes en attente de paiement (déjà retirés du stock)
  const reserved = await prisma.orderItem.groupBy({
    by: ["variantId"],
    where: { order: { status: "PENDING" }, variant: { colorway: { productId: id } } },
    _sum: { quantity: true },
  });
  // Exemplaires vendus (commandes payées)
  const sold = await prisma.orderItem.aggregate({
    where: { order: { status: "PAID" }, variant: { colorway: { productId: id } } },
    _sum: { quantity: true },
  });
  return {
    product,
    reserved: Object.fromEntries(reserved.map((r) => [r.variantId!, r._sum.quantity ?? 0])) as Record<string, number>,
    sold: sold._sum.quantity ?? 0,
  };
}

export type AdminProductDetail = NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>;
