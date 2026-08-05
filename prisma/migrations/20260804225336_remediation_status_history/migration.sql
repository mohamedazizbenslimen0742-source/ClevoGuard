-- CreateTable
CREATE TABLE "RemediationStatusChange" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "fromStatus" "RemediationStatus",
    "toStatus" "RemediationStatus" NOT NULL,
    "changedById" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RemediationStatusChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RemediationStatusChange_taskId_changedAt_idx" ON "RemediationStatusChange"("taskId", "changedAt");

-- AddForeignKey
ALTER TABLE "RemediationStatusChange" ADD CONSTRAINT "RemediationStatusChange_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "RemediationTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RemediationStatusChange" ADD CONSTRAINT "RemediationStatusChange_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
