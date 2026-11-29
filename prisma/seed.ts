import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Cushion } from "../src/generated/prisma/client";
import { bestSellers } from "../src/data/catalog";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const cushionMap: Record<string, Cushion> = { "+": "LOW", "++": "MEDIUM", "+++": "HIGH" };

async function main() {
  for (const p of bestSellers) {
    const data = {
      name: p.name,
      category: p.category,
      use: p.use,
      cushion: cushionMap[p.cushion],
      colors: p.colors,
      priceCents: p.price * 100,
      badge: p.badge ?? null,
      bestSeller: true,
      upperColor: p.upper,
      logoColor: p.logo,
    };
    await prisma.product.upsert({ where: { slug: p.slug }, update: data, create: { slug: p.slug, ...data } });
  }
  console.log(`Seed : ${bestSellers.length} produits.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
