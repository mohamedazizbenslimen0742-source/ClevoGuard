import "server-only";

import type { ComparisonFinding } from "@/domain/types";
import { formatDateFr } from "@/lib/format";
import { requirePermission } from "@/server/auth/guards";
import {
  assertComparable,
  type ComparableScan,
} from "@/server/comparison/compatibility";
import {
  compareScans,
  type ComparableOccurrence,
} from "@/server/comparison/matcher";
import { scanRiskScore } from "@/server/comparison/risk";
import { prisma } from "@/server/db/prisma";
import { notFound } from "@/server/errors";
import { toUiOutcome, toUiSeverity } from "@/server/mappers/enums";
import { recordAuditEvent } from "@/server/services/audit.service";

/**
 * Comparaison entre un scan initial et un scan de validation.
 *
 * Le rapprochement repose sur l'identité des constats, elle-même dérivée de
 * l'empreinte stable calculée à l'import. Le résultat est persisté : une
 * comparaison consultée aujourd'hui affichera les mêmes chiffres demain, même
 * si de nouveaux scans sont importés entre-temps.
 */

export interface ComparableScanOption {
  assetId: string;
  assetName: string;
  id: string;
  label: string;
  type: string;
}

export interface ComparisonView {
  baselineScanDate: string;
  baselineScanName: string;
  findings: ComparisonFinding[];
  fixedCount: number;
  newCount: number;
  persistentCount: number;
  remediationRate: number;
  riskScoreAfter: number;
  riskScoreBefore: number;
  validationScanDate: string;
  validationScanName: string;
}

/** Un scan interrompu peut n'avoir aucune date de fin exploitable. */
function formatScanDate(endedAt: Date | null, startedAt: Date | null): string {
  const value = endedAt ?? startedAt;

  return value ? formatDateFr(value) : "—";
}

/** Scans éligibles à une comparaison, groupés par actif côté interface. */
export async function listComparableScans(): Promise<ComparableScanOption[]> {
  const user = await requirePermission("comparison:read");

  const scans = await prisma.scan.findMany({
    where: { organizationId: user.organizationId, status: "COMPLETED" },
    orderBy: [{ assetId: "asc" }, { scanEndedAt: "asc" }],
    select: {
      id: true,
      name: true,
      type: true,
      assetId: true,
      scanEndedAt: true,
      scanStartedAt: true,
      asset: { select: { name: true } },
    },
  });

  return scans.map((scan) => ({
    assetId: scan.assetId,
    assetName: scan.asset.name,
    id: scan.id,
    label: `${scan.name} · ${formatScanDate(scan.scanEndedAt, scan.scanStartedAt)}`,
    type: scan.type,
  }));
}

async function loadScan(
  organizationId: string,
  scanId: string,
): Promise<ComparableScan & { name: string; startedAt: Date | null }> {
  const scan = await prisma.scan.findFirst({
    where: { id: scanId, organizationId },
    select: {
      id: true,
      name: true,
      assetId: true,
      status: true,
      scanEndedAt: true,
      scanStartedAt: true,
      _count: { select: { occurrences: true } },
    },
  });

  if (!scan) throw notFound("Le scan sélectionné est introuvable.");

  return {
    assetId: scan.assetId,
    id: scan.id,
    name: scan.name,
    occurrenceCount: scan._count.occurrences,
    scannedAt: scan.scanEndedAt ?? scan.scanStartedAt,
    startedAt: scan.scanStartedAt,
    status: scan.status,
  };
}

async function loadOccurrences(
  scanId: string,
): Promise<ComparableOccurrence[]> {
  const occurrences = await prisma.findingOccurrence.findMany({
    where: { scanId },
    select: {
      cvss: true,
      severity: true,
      finding: { select: { id: true, assetId: true, title: true } },
    },
  });

  return occurrences.map((occurrence) => ({
    assetId: occurrence.finding.assetId,
    cvss: occurrence.cvss,
    findingId: occurrence.finding.id,
    severity: occurrence.severity,
    title: occurrence.finding.title,
  }));
}

export interface ComputeComparisonInput {
  baselineScanId: string;
  validationScanId: string;
}

/**
 * Calcule — ou recalcule — une comparaison et l'enregistre.
 *
 * L'écriture est idempotente sur la paire de scans : relancer le calcul met à
 * jour l'enregistrement existant plutôt que d'en créer un second, ce qui
 * garantit qu'une même paire ne produit jamais deux historiques divergents.
 */
export async function computeComparison({
  baselineScanId,
  validationScanId,
}: ComputeComparisonInput): Promise<ComparisonView> {
  const user = await requirePermission("remediation:write");

  const [baseline, validation] = await Promise.all([
    loadScan(user.organizationId, baselineScanId),
    loadScan(user.organizationId, validationScanId),
  ]);

  assertComparable(baseline, validation);

  const [before, after] = await Promise.all([
    loadOccurrences(baseline.id),
    loadOccurrences(validation.id),
  ]);

  const summary = compareScans(before, after);
  const riskScoreBefore = scanRiskScore(before.map(({ severity }) => severity));
  const riskScoreAfter = scanRiskScore(after.map(({ severity }) => severity));

  await prisma.$transaction(async (tx) => {
    const comparison = await tx.scanComparison.upsert({
      where: {
        baselineScanId_validationScanId: {
          baselineScanId: baseline.id,
          validationScanId: validation.id,
        },
      },
      update: {
        fixedCount: summary.fixedCount,
        persistentCount: summary.persistentCount,
        newCount: summary.newCount,
        remediationRate: summary.remediationRate,
        riskScoreBefore,
        riskScoreAfter,
        generatedById: user.id,
      },
      create: {
        organizationId: user.organizationId,
        baselineScanId: baseline.id,
        validationScanId: validation.id,
        fixedCount: summary.fixedCount,
        persistentCount: summary.persistentCount,
        newCount: summary.newCount,
        remediationRate: summary.remediationRate,
        riskScoreBefore,
        riskScoreAfter,
        generatedById: user.id,
      },
      select: { id: true },
    });

    // Le détail est intégralement reconstruit : il dérive du calcul et n'a pas
    // de valeur propre à préserver.
    await tx.scanComparisonItem.deleteMany({
      where: { comparisonId: comparison.id },
    });

    await tx.scanComparisonItem.createMany({
      data: summary.items.map((item) => ({
        comparisonId: comparison.id,
        findingId: item.findingId,
        assetId: item.assetId,
        title: item.title,
        severity: item.severity,
        outcome: item.outcome,
        cvssBefore: item.cvssBefore,
        cvssAfter: item.cvssAfter,
        severityBefore: item.severityBefore,
        severityAfter: item.severityAfter,
        severityShift: item.severityShift,
      })),
    });

    await recordAuditEvent(
      user,
      {
        category: "SCAN",
        action: "comparison.compute",
        label: `Comparaison « ${baseline.name} » → « ${validation.name} »`,
        targetType: "ScanComparison",
        targetId: comparison.id,
        metadata: {
          fixed: summary.fixedCount,
          persistent: summary.persistentCount,
          new: summary.newCount,
        },
      },
      tx,
    );
  });

  return {
    baselineScanDate: formatScanDate(baseline.scannedAt, baseline.startedAt),
    baselineScanName: baseline.name,
    findings: summary.items.map((item) => ({
      assetId: item.assetId,
      cvssAfter: item.cvssAfter,
      cvssBefore: item.cvssBefore,
      id: item.findingId,
      outcome: toUiOutcome(item.outcome),
      severity: toUiSeverity(item.severity),
      title: item.title,
    })),
    fixedCount: summary.fixedCount,
    newCount: summary.newCount,
    persistentCount: summary.persistentCount,
    remediationRate: summary.remediationRate,
    riskScoreAfter,
    riskScoreBefore,
    validationScanDate: formatScanDate(
      validation.scannedAt,
      validation.startedAt,
    ),
    validationScanName: validation.name,
  };
}

/** Dernière comparaison enregistrée, telle qu'elle a été calculée. */
export async function getLatestComparison(): Promise<ComparisonView | null> {
  const user = await requirePermission("comparison:read");

  const comparison = await prisma.scanComparison.findFirst({
    where: { organizationId: user.organizationId },
    orderBy: { createdAt: "desc" },
    include: {
      items: { orderBy: [{ outcome: "asc" }, { title: "asc" }] },
      baselineScan: {
        select: { name: true, scanEndedAt: true, scanStartedAt: true },
      },
      validationScan: {
        select: { name: true, scanEndedAt: true, scanStartedAt: true },
      },
    },
  });

  if (!comparison) return null;

  return {
    baselineScanDate: formatScanDate(
      comparison.baselineScan.scanEndedAt,
      comparison.baselineScan.scanStartedAt,
    ),
    baselineScanName: comparison.baselineScan.name,
    findings: comparison.items.map((item) => ({
      assetId: item.assetId ?? "",
      cvssAfter: item.cvssAfter,
      cvssBefore: item.cvssBefore,
      id: item.findingId ?? item.id,
      outcome: toUiOutcome(item.outcome),
      severity: toUiSeverity(item.severity),
      title: item.title,
    })),
    fixedCount: comparison.fixedCount,
    newCount: comparison.newCount,
    persistentCount: comparison.persistentCount,
    remediationRate: Math.round(comparison.remediationRate),
    riskScoreAfter: comparison.riskScoreAfter,
    riskScoreBefore: comparison.riskScoreBefore,
    validationScanDate: formatScanDate(
      comparison.validationScan.scanEndedAt,
      comparison.validationScan.scanStartedAt,
    ),
    validationScanName: comparison.validationScan.name,
  };
}
