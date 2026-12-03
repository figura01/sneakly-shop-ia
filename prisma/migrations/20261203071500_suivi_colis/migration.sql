-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "trackerId" TEXT,
ADD COLUMN     "trackingEstDelivery" TIMESTAMP(3),
ADD COLUMN     "trackingEvents" JSONB,
ADD COLUMN     "trackingStatus" TEXT,
ADD COLUMN     "trackingUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "trackingUrl" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Order_trackerId_key" ON "Order"("trackerId");

