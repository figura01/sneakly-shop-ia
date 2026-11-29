-- CreateEnum
CREATE TYPE "Cushion" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "use" TEXT NOT NULL,
    "cushion" "Cushion" NOT NULL,
    "colors" INTEGER NOT NULL DEFAULT 1,
    "priceCents" INTEGER NOT NULL,
    "badge" TEXT,
    "bestSeller" BOOLEAN NOT NULL DEFAULT false,
    "upperColor" TEXT NOT NULL,
    "logoColor" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE INDEX "Product_bestSeller_idx" ON "Product"("bestSeller");
