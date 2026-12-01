-- Tailles : grille de tailles par produit (pointure EU, vêtement, chaussettes, taille unique)
-- et ordre d'affichage des tailles. Les produits et stocks existants sont conservés.

-- CreateEnum
CREATE TYPE "SizeSystem" AS ENUM ('SHOE_EU', 'APPAREL', 'SOCK', 'ONE_SIZE');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "sizeSystem" "SizeSystem" NOT NULL DEFAULT 'SHOE_EU';

-- AlterTable
ALTER TABLE "Variant" ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Variant_colorwayId_position_idx" ON "Variant"("colorwayId", "position");

-- Grille des produits existants, déduite du type et des tailles en base
UPDATE "Product" SET "sizeSystem" = 'APPAREL' WHERE "type" = 'APPAREL';
UPDATE "Product" p SET "sizeSystem" = 'ONE_SIZE'
WHERE p."type" = 'ACCESSORY'
  AND NOT EXISTS (
    SELECT 1 FROM "Variant" v JOIN "Colorway" c ON c."id" = v."colorwayId"
    WHERE c."productId" = p."id" AND v."size" <> 'TU'
  );
UPDATE "Product" SET "sizeSystem" = 'SOCK' WHERE "type" = 'ACCESSORY' AND "sizeSystem" = 'SHOE_EU';

-- Ordre des tailles existantes : celui de leur création (le seed les crée de la plus petite à la plus grande)
UPDATE "Variant" v SET "position" = o.rn
FROM (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "colorwayId" ORDER BY "createdAt", "id") - 1 AS rn
  FROM "Variant"
) o
WHERE v."id" = o."id";
