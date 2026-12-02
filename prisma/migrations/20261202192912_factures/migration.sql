-- CreateEnum
CREATE TYPE "VatMode" AS ENUM ('STANDARD', 'EXEMPT');

-- CreateTable
CREATE TABLE "ShopSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "legalName" TEXT NOT NULL,
    "legalForm" TEXT NOT NULL,
    "shareCapital" TEXT,
    "address" TEXT NOT NULL,
    "siret" TEXT NOT NULL,
    "rcs" TEXT,
    "vatNumber" TEXT,
    "vatMode" "VatMode" NOT NULL DEFAULT 'STANDARD',
    "vatRateBps" INTEGER NOT NULL DEFAULT 2000,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'FA',
    "invoiceNote" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "sequence" INTEGER NOT NULL,
    "orderId" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "currency" "Currency" NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "vatCents" INTEGER NOT NULL,
    "data" JSONB NOT NULL,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_number_key" ON "Invoice"("number");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_orderId_key" ON "Invoice"("orderId");

-- CreateIndex
CREATE INDEX "Invoice_issuedAt_idx" ON "Invoice"("issuedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_year_sequence_key" ON "Invoice"("year", "sequence");

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Une seule ligne de paramètres
ALTER TABLE "ShopSettings" ADD CONSTRAINT "ShopSettings_single_row" CHECK ("id" = 1);

-- Identité de démonstration (projet fictif) : à remplacer dans /admin/parametres
INSERT INTO "ShopSettings" ("id", "legalName", "legalForm", "shareCapital", "address", "siret", "rcs", "vatNumber", "vatMode", "vatRateBps", "email", "invoicePrefix", "invoiceNote", "updatedAt")
VALUES (1, 'Sneakly (boutique de démonstration)', 'SAS', '1 000 €', E'12 rue des Coureurs\n75011 Paris\nFrance', '000 000 000 00000 (fictif)', 'RCS Paris (fictif)', 'FR00 000000000 (fictif)', 'STANDARD', 2000, 'contact@sneakly.example', 'FA', 'Boutique fictive réalisée pour un projet de démonstration : aucune vente réelle.', CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
