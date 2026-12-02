-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "confirmationEmailAt" TIMESTAMP(3),
ADD COLUMN     "shippingEmailAt" TIMESTAMP(3);
