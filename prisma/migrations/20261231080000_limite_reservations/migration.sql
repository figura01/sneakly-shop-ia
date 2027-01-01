-- Empreinte de l'adresse IP qui a passé la commande : limite les réservations de stock sans paiement
ALTER TABLE "Order" ADD COLUMN "clientKey" TEXT;
CREATE INDEX "Order_clientKey_createdAt_idx" ON "Order"("clientKey", "createdAt");
