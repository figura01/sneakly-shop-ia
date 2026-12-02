// Catalogue de démonstration (prisma/seed-data.ts). Rejouable sans risque :
// - les produits, coloris et prix sont créés ou mis à jour (clés : slug, slug + code coloris, devise) ;
// - les tailles (SKU) manquantes sont créées avec un stock de départ ; l'ordre des tailles est mis à jour,
//   mais le stock d'une taille existante n'est jamais écrasé ;
// - rien n'est supprimé ;
// - un compte administrateur est créé (voir prisma/seed-admin.ts : jamais de mot de passe par défaut en production).
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Currency } from "../src/generated/prisma/client";
import { PRODUCT_IMAGE_FOLDER } from "../src/lib/cloudinary";
import { seedAdmin } from "./seed-admin";
import { pricesFor, products, stockFor } from "./seed-data";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const DAY = 24 * 60 * 60 * 1000;
const skuPart = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "");

async function main() {
  const now = Date.now();
  let variantCount = 0;
  let imageCount = 0;

  for (const p of products) {
    const data = {
      name: p.name,
      description: p.description,
      type: p.type ?? "SHOES",
      sizeSystem: p.sizes.system,
      activity: p.activity,
      gender: p.gender,
      terrain: p.terrain ?? null,
      cushion: p.cushion ?? null,
      dropMm: p.dropMm ?? null,
      weightGrams: p.weightGrams ?? null,
      badge: p.badge ?? null,
      bestSeller: p.bestSeller ?? false,
      releasedAt: new Date(now - p.releasedDaysAgo * DAY),
    };

    await prisma.$transaction(async (tx) => {
      const product = await tx.product.upsert({
        where: { slug: p.slug },
        update: data,
        create: { slug: p.slug, ...data },
      });

      const prices = pricesFor(p.price);
      const compareAt = p.compareAt ? pricesFor(p.compareAt) : null;
      for (const [currency, amount] of Object.entries(prices) as [Currency, number][]) {
        const values = { amountCents: amount * 100, compareAtCents: compareAt ? compareAt[currency] * 100 : null };
        await tx.price.upsert({
          where: { productId_currency: { productId: product.id, currency } },
          update: values,
          create: { productId: product.id, currency, ...values },
        });
      }

      for (const [position, c] of p.colorways.entries()) {
        const values = { name: c.name, upperColor: c.upper, logoColor: c.logo, position };
        const colorway = await tx.colorway.upsert({
          where: { productId_code: { productId: product.id, code: c.code } },
          update: values,
          create: { productId: product.id, code: c.code, ...values },
        });

        const variants = p.sizes.values.map((size, position) => {
          const sku = `SNK-${skuPart(p.slug)}-${c.code}-${skuPart(size)}`;
          return { colorwayId: colorway.id, sku, size, position, stock: stockFor(sku) };
        });
        const { count } = await tx.variant.createMany({ data: variants, skipDuplicates: true });
        variantCount += count;
        // Tailles déjà en base : seul l'ordre d'affichage est remis à jour
        for (const v of variants) {
          await tx.variant.updateMany({ where: { sku: v.sku, position: { not: v.position } }, data: { position: v.position } });
        }

        // Photo de profil sur Cloudinary (public_id = nom du fichier sans extension), ajoutée si absente
        const url = `${PRODUCT_IMAGE_FOLDER}/${p.slug}-${c.code}-1`;
        const hasImage = await tx.productImage.findFirst({ where: { colorwayId: colorway.id, url }, select: { id: true } });
        if (!hasImage) {
          await tx.productImage.create({
            data: { colorwayId: colorway.id, url, alt: `${p.name}, coloris ${c.name}`, position: 0 },
          });
          imageCount += 1;
        }
      }
    });
  }

  await seedAdmin(prisma);

  console.log(`Seed : ${products.length} produits, ${variantCount} nouvelles tailles, ${imageCount} nouvelles photos.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
