-- Fiches produits en anglais (site /en). Colonnes facultatives : vides, le site affiche le texte français.
-- Le catalogue de départ est complété par le seed (prisma/seed.ts), qui ne remplit que les champs encore vides.

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "nameEn" TEXT,
ADD COLUMN     "descriptionEn" TEXT;

-- AlterTable
ALTER TABLE "Colorway" ADD COLUMN     "nameEn" TEXT;

-- AlterTable
ALTER TABLE "ProductImage" ADD COLUMN     "altEn" TEXT;

-- AlterTable : noms anglais copiés sur les lignes de commande (client qui commande sur /en)
ALTER TABLE "OrderItem" ADD COLUMN     "productNameEn" TEXT,
ADD COLUMN     "colorwayNameEn" TEXT;
