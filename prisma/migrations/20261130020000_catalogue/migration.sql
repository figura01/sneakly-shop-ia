-- Catalogue : coloris, tailles (variantes), stock, photos et prix fixes par devise.
--
-- Migration écrite à la main pour conserver les produits existants : les colonnes
-- supprimées (category, use, priceCents, upperColor, logoColor) sont d'abord
-- recopiées dans les nouvelles colonnes et tables, puis supprimées.

-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('SHOES', 'APPAREL', 'ACCESSORY');
CREATE TYPE "Activity" AS ENUM ('RUNNING', 'TRAIL', 'LIFESTYLE');
CREATE TYPE "Gender" AS ENUM ('MEN', 'WOMEN', 'UNISEX', 'KIDS');
CREATE TYPE "Terrain" AS ENUM ('ROAD', 'TRAIL', 'RACE', 'EVERYDAY', 'RECOVERY');
CREATE TYPE "Currency" AS ENUM ('EUR', 'USD', 'GBP', 'CHF');

-- Nouvelles colonnes (activity et gender d'abord sans NOT NULL, remplies plus bas)
ALTER TABLE "Product"
ADD COLUMN     "activity" "Activity",
ADD COLUMN     "gender" "Gender",
ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "dropMm" INTEGER,
ADD COLUMN     "published" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "releasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "terrain" "Terrain",
ADD COLUMN     "type" "ProductType" NOT NULL DEFAULT 'SHOES',
ADD COLUMN     "weightGrams" INTEGER,
ALTER COLUMN "cushion" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Colorway" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "upperColor" TEXT NOT NULL,
    "logoColor" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Colorway_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" TEXT NOT NULL,
    "colorwayId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Variant" (
    "id" TEXT NOT NULL,
    "colorwayId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Variant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Price" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "currency" "Currency" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "compareAtCents" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Price_pkey" PRIMARY KEY ("id")
);

-- Reprise des données existantes ---------------------------------------------

-- « Running · Hommes » -> activity RUNNING, gender MEN
UPDATE "Product" SET
  "activity" = (CASE split_part("category", ' · ', 1)
    WHEN 'Trail' THEN 'TRAIL'
    WHEN 'Lifestyle' THEN 'LIFESTYLE'
    ELSE 'RUNNING'
  END)::"Activity",
  "gender" = (CASE split_part("category", ' · ', 2)
    WHEN 'Hommes' THEN 'MEN'
    WHEN 'Femmes' THEN 'WOMEN'
    WHEN 'Enfants' THEN 'KIDS'
    ELSE 'UNISEX'
  END)::"Gender",
  "terrain" = (CASE "use"
    WHEN 'Route' THEN 'ROAD'
    WHEN 'Trail' THEN 'TRAIL'
    WHEN 'Compétition' THEN 'RACE'
    WHEN 'Quotidien' THEN 'EVERYDAY'
    WHEN 'Récupération' THEN 'RECOVERY'
  END)::"Terrain",
  "releasedAt" = "createdAt";

-- Un coloris « 001 » par produit, avec les couleurs de la silhouette
INSERT INTO "Colorway" ("id", "productId", "code", "name", "upperColor", "logoColor", "position", "updatedAt")
SELECT 'mig_' || md5("id" || ':colorway'), "id", '001', 'Coloris 1', "upperColor", "logoColor", 0, CURRENT_TIMESTAMP
FROM "Product";

-- Le prix en euros
INSERT INTO "Price" ("id", "productId", "currency", "amountCents", "updatedAt")
SELECT 'mig_' || md5("id" || ':eur'), "id", 'EUR', "priceCents", CURRENT_TIMESTAMP
FROM "Product";

ALTER TABLE "Product"
ALTER COLUMN "activity" SET NOT NULL,
ALTER COLUMN "gender" SET NOT NULL;

-- Anciennes colonnes, désormais reprises ailleurs
DROP INDEX "Product_bestSeller_idx";

ALTER TABLE "Product" DROP COLUMN "category",
DROP COLUMN "colors",
DROP COLUMN "logoColor",
DROP COLUMN "priceCents",
DROP COLUMN "upperColor",
DROP COLUMN "use";

-- Index et clés étrangères ----------------------------------------------------

CREATE INDEX "Colorway_productId_position_idx" ON "Colorway"("productId", "position");
CREATE UNIQUE INDEX "Colorway_productId_code_key" ON "Colorway"("productId", "code");
CREATE INDEX "ProductImage_colorwayId_position_idx" ON "ProductImage"("colorwayId", "position");
CREATE UNIQUE INDEX "Variant_sku_key" ON "Variant"("sku");
CREATE INDEX "Variant_size_stock_idx" ON "Variant"("size", "stock");
CREATE UNIQUE INDEX "Variant_colorwayId_size_key" ON "Variant"("colorwayId", "size");
CREATE INDEX "Price_currency_amountCents_idx" ON "Price"("currency", "amountCents");
CREATE UNIQUE INDEX "Price_productId_currency_key" ON "Price"("productId", "currency");
CREATE INDEX "Product_published_bestSeller_idx" ON "Product"("published", "bestSeller");
CREATE INDEX "Product_published_activity_gender_idx" ON "Product"("published", "activity", "gender");
CREATE INDEX "Product_published_terrain_idx" ON "Product"("published", "terrain");
CREATE INDEX "Product_releasedAt_idx" ON "Product"("releasedAt");

ALTER TABLE "Colorway" ADD CONSTRAINT "Colorway_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_colorwayId_fkey" FOREIGN KEY ("colorwayId") REFERENCES "Colorway"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_colorwayId_fkey" FOREIGN KEY ("colorwayId") REFERENCES "Colorway"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Price" ADD CONSTRAINT "Price_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
