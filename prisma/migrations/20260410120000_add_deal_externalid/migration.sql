-- AlterTable
ALTER TABLE "deals" ADD COLUMN "externalId" TEXT;
ALTER TABLE "deals" ADD COLUMN "source" TEXT;

-- CreateIndex
CREATE INDEX "deals_externalId_idx" ON "deals"("externalId");
