// Catalogue de démonstration (prisma/seed-data.ts). Rejouable sans risque :
// - les produits manquants sont créés avec leurs prix, les coloris manquants aussi (clés : slug, slug + code
//   coloris) ; un produit, un prix ou un coloris existant n'est jamais modifié : le catalogue se gère dans
//   l'administration (/admin/produits) ;
// - version anglaise (nom, description, noms de coloris, textes alternatifs des photos) : remplie seulement là
//   où elle est encore vide, y compris sur un produit existant (une traduction saisie dans l'admin est gardée) ;
// - les tailles (SKU) manquantes sont créées avec un stock de départ ; l'ordre des tailles est mis à jour,
//   mais le stock d'une taille existante n'est jamais écrasé ;
// - rien n'est supprimé ;
// - un compte administrateur est créé (voir prisma/seed-admin.ts : jamais de mot de passe par défaut en production).
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Currency } from "../src/generated/prisma/client";
import { PRODUCT_IMAGE_FOLDER } from "../src/lib/cloudinary";
import { seedAdmin } from "./seed-admin";
import { colourwayNameEn, pricesFor, products, stockFor } from "./seed-data";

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
      nameEn: p.nameEn ?? null,
      descriptionEn: p.descriptionEn,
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
      // Produit existant : géré depuis l'administration, ni ses infos ni ses prix ne sont touchés
      // (une devise retirée dans l'admin ne doit pas revenir au déploiement suivant)
      const existing = await tx.product.findUnique({ where: { slug: p.slug }, select: { id: true, name: true } });
      const product = existing ?? (await tx.product.create({ data: { slug: p.slug, ...data } }));
      // Produit existant : la traduction anglaise ne remplit que les champs encore vides, et seulement si le
      // texte français est toujours celui du catalogue de départ (sinon elle ne lui correspondrait plus)
      const sameName = !existing || existing.name === p.name;
      if (existing) {
        if (p.nameEn && sameName) await tx.product.updateMany({ where: { id: product.id, nameEn: null }, data: { nameEn: p.nameEn } });
        await tx.product.updateMany({
          where: { id: product.id, description: p.description, descriptionEn: null },
          data: { descriptionEn: p.descriptionEn },
        });
      }
      const nameEn = p.nameEn ?? p.name;

      if (!existing) {
        const prices = pricesFor(p.price);
        const compareAt = p.compareAt ? pricesFor(p.compareAt) : null;
        await tx.price.createMany({
          data: (Object.entries(prices) as [Currency, number][]).map(([currency, amount]) => ({
            productId: product.id,
            currency,
            amountCents: amount * 100,
            compareAtCents: compareAt ? compareAt[currency] * 100 : null,
          })),
        });
      }

      for (const [position, c] of p.colorways.entries()) {
        const colourEn = colourwayNameEn(c.name);
        const values = { name: c.name, nameEn: colourEn, upperColor: c.upper, logoColor: c.logo, position };
        const colorway = await tx.colorway.upsert({
          where: { productId_code: { productId: product.id, code: c.code } },
          update: {}, // coloris existant : jamais écrasé
          create: { productId: product.id, code: c.code, ...values },
        });
        await tx.colorway.updateMany({ where: { id: colorway.id, name: c.name, nameEn: null }, data: { nameEn: colourEn } });
        const sameColourway = colorway.name === c.name;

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
        const altEn = `${nameEn} in ${colourEn}`;
        const hasImage = await tx.productImage.findFirst({ where: { colorwayId: colorway.id, url }, select: { id: true } });
        if (!hasImage) {
          await tx.productImage.create({
            data: { colorwayId: colorway.id, url, alt: `${p.name}, coloris ${c.name}`, altEn, position: 0 },
          });
          imageCount += 1;
        } else if (sameName && sameColourway) {
          await tx.productImage.updateMany({ where: { colorwayId: colorway.id, url, altEn: null }, data: { altEn } });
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
