-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "requestedVariantId" INTEGER;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_requestedVariantId_fkey" FOREIGN KEY ("requestedVariantId") REFERENCES "Variant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
