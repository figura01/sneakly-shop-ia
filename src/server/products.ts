import "server-only";
import { prisma } from "./db";

// Couche d'accès aux données produit : les pages et Server Actions passent par ici, jamais par Prisma directement.
export async function getBestSellers() {
  return prisma.product.findMany({ where: { bestSeller: true }, orderBy: { createdAt: "asc" } });
}

export async function getProductBySlug(slug: string) {
  return prisma.product.findUnique({ where: { slug } });
}
