-- AlterTable
ALTER TABLE "GeneratedReport" ADD COLUMN     "anonymised" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "assetId" TEXT,
ADD COLUMN     "checksum" TEXT,
ADD COLUMN     "content" BYTEA,
ADD COLUMN     "errorMessage" TEXT,
ADD COLUMN     "fileName" TEXT,
ADD COLUMN     "pageCount" INTEGER,
ADD COLUMN     "scanId" TEXT,
ADD COLUMN     "snapshot" JSONB;

-- CreateIndex
CREATE INDEX "GeneratedReport_organizationId_createdAt_idx" ON "GeneratedReport"("organizationId", "createdAt");

-- AddForeignKey
ALTER TABLE "GeneratedReport" ADD CONSTRAINT "GeneratedReport_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeneratedReport" ADD CONSTRAINT "GeneratedReport_scanId_fkey" FOREIGN KEY ("scanId") REFERENCES "Scan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
