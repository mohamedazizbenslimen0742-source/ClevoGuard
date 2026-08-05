-- CreateEnum
CREATE TYPE "SeverityShift" AS ENUM ('AGGRAVATED', 'IMPROVED', 'UNCHANGED');

-- AlterTable
ALTER TABLE "ScanComparisonItem" ADD COLUMN     "severityAfter" "Severity",
ADD COLUMN     "severityBefore" "Severity",
ADD COLUMN     "severityShift" "SeverityShift";
