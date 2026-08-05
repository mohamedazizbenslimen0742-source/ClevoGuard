import "server-only";

import type { Scan } from "@/domain/types";
import type { ScanModel } from "@/generated/prisma/models";
import { formatDateTimeFr } from "@/lib/format";
import { requirePermission } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { toUiScanStatus, toUiScanType } from "@/server/mappers/enums";

/**
 * Le nombre de constats d'un scan correspond au nombre d'occurrences qui lui
 * sont rattachées : c'est bien ce que le scan a observé, indépendamment de
 * l'état de remédiation atteint depuis.
 */
async function countOccurrencesByScan(
  organizationId: string,
  onlyCritical: boolean,
): Promise<Map<string, number>> {
  const rows = await prisma.findingOccurrence.groupBy({
    by: ["scanId"],
    where: {
      scan: { organizationId },
      ...(onlyCritical ? { severity: "CRITICAL" as const } : {}),
    },
    _count: { _all: true },
  });

  return new Map(rows.map((row) => [row.scanId, row._count._all]));
}

function toScanDto(
  scan: ScanModel,
  findings: number,
  criticalFindings: number,
): Scan {
  const scanDate = scan.scanEndedAt ?? scan.scanStartedAt;

  return {
    id: scan.id,
    name: scan.name,
    assetId: scan.assetId,
    type: toUiScanType(scan.type),
    status: toUiScanStatus(scan.status),
    progress: scan.progress,
    importedAt: formatDateTimeFr(scan.importedAt),
    // Un scan interrompu peut n'avoir aucune date de fin exploitable.
    scanDate: scanDate ? formatDateTimeFr(scanDate) : "—",
    importedBy: scan.importedByName,
    duration: scan.durationLabel ?? "—",
    warnings: scan.parseWarnings,
    findings,
    criticalFindings,
  };
}

export async function listScans(): Promise<Scan[]> {
  const user = await requirePermission("scan:read");

  const [scans, counts, criticalCounts] = await Promise.all([
    prisma.scan.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { importedAt: "desc" },
    }),
    countOccurrencesByScan(user.organizationId, false),
    countOccurrencesByScan(user.organizationId, true),
  ]);

  return scans.map((scan) =>
    toScanDto(scan, counts.get(scan.id) ?? 0, criticalCounts.get(scan.id) ?? 0),
  );
}

export async function getScanById(scanId: string): Promise<Scan | null> {
  const user = await requirePermission("scan:read");

  const scan = await prisma.scan.findFirst({
    where: { id: scanId, organizationId: user.organizationId },
  });

  if (!scan) return null;

  const [findings, criticalFindings] = await Promise.all([
    prisma.findingOccurrence.count({ where: { scanId } }),
    prisma.findingOccurrence.count({ where: { scanId, severity: "CRITICAL" } }),
  ]);

  return toScanDto(scan, findings, criticalFindings);
}
