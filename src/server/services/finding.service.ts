import "server-only";

import type { Vulnerability } from "@/domain/types";
import type { FindingModel } from "@/generated/prisma/models";
import { formatDateFr } from "@/lib/format";
import { requirePermission } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import {
  toUiPriority,
  toUiRemediationStatus,
  toUiSeverity,
} from "@/server/mappers/enums";

function toVulnerabilityDto(finding: FindingModel): Vulnerability {
  return {
    id: finding.id,
    title: finding.title,
    assetId: finding.assetId,
    severity: toUiSeverity(finding.severity),
    cvss: finding.cvss ?? 0,
    cves: finding.cves,
    port: finding.port,
    protocol: finding.protocol,
    service: finding.service ?? "—",
    status: toUiRemediationStatus(finding.remediationStatus),
    priority: toUiPriority(finding.priority),
    firstDetected: formatDateFr(finding.firstDetectedAt),
    lastDetected: formatDateFr(finding.lastDetectedAt),
    nvt: finding.nvtOid,
    description: finding.description,
    evidence: finding.evidence ?? "—",
    businessImpact: finding.businessImpact ?? "—",
    solution: finding.solution ?? "—",
    references: finding.referenceLinks,
  };
}

/**
 * Tri par gravité décroissante puis CVSS. L'ordre des valeurs de l'énumération
 * `Severity` va de CRITICAL à INFO : un tri ascendant place donc les constats
 * les plus graves en tête, ce qui correspond à la lecture attendue par un
 * analyste SOC.
 */
export async function listVulnerabilities(): Promise<Vulnerability[]> {
  const user = await requirePermission("vulnerability:read");

  const findings = await prisma.finding.findMany({
    where: { organizationId: user.organizationId },
    orderBy: [{ severity: "asc" }, { cvss: "desc" }, { title: "asc" }],
  });

  return findings.map(toVulnerabilityDto);
}

export async function getVulnerabilityById(
  findingId: string,
): Promise<Vulnerability | null> {
  const user = await requirePermission("vulnerability:read");

  const finding = await prisma.finding.findFirst({
    where: { id: findingId, organizationId: user.organizationId },
  });

  return finding ? toVulnerabilityDto(finding) : null;
}

export interface FindingDetectionEntry {
  date: string;
  scanName: string;
  severity: Vulnerability["severity"];
}

/** Historique de détection d'un constat, scan par scan. */
export async function listFindingDetections(
  findingId: string,
): Promise<FindingDetectionEntry[]> {
  const user = await requirePermission("vulnerability:read");

  const occurrences = await prisma.findingOccurrence.findMany({
    where: { findingId, scan: { organizationId: user.organizationId } },
    orderBy: { detectedAt: "desc" },
    include: { scan: { select: { name: true } } },
  });

  return occurrences.map((occurrence) => ({
    date: formatDateFr(occurrence.detectedAt),
    scanName: occurrence.scan.name,
    severity: toUiSeverity(occurrence.severity),
  }));
}
