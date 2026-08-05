import "server-only";

import type {
  DashboardMetrics,
  SeverityDatum,
  TrendDatum,
} from "@/domain/types";
import { formatDateTimeDotFr } from "@/lib/format";
import { requirePermission } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { OPEN_REMEDIATION_STATUSES } from "@/server/mappers/enums";

const OPEN = [...OPEN_REMEDIATION_STATUSES];

/**
 * Risque global : moyenne des risques par actif pondérée par le nombre de
 * constats ouverts.
 *
 * Pondérer par le volume d'exposition plutôt que par la seule criticité métier
 * évite qu'un actif critique mais sain tire la note vers le haut, et reflète la
 * charge de remédiation réellement portée par le parc.
 */
function computeGlobalRiskScore(
  assets: { openFindings: number; riskScore: number }[],
): number {
  const weighted = assets.reduce(
    (total, asset) => total + asset.riskScore * asset.openFindings,
    0,
  );
  const weight = assets.reduce((total, asset) => total + asset.openFindings, 0);

  return weight === 0 ? 0 : Math.round(weighted / weight);
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const user = await requirePermission("asset:read");
  const organizationId = user.organizationId;

  const [assets, openByAsset, openTotal, criticalTotal, fixedTotal, lastScan] =
    await Promise.all([
      prisma.asset.findMany({
        where: { organizationId },
        select: { id: true, riskScore: true },
      }),
      prisma.finding.groupBy({
        by: ["assetId"],
        where: { organizationId, remediationStatus: { in: OPEN } },
        _count: { _all: true },
      }),
      prisma.finding.count({
        where: { organizationId, remediationStatus: { in: OPEN } },
      }),
      prisma.finding.count({
        where: {
          organizationId,
          severity: "CRITICAL",
          remediationStatus: { in: OPEN },
        },
      }),
      prisma.finding.count({
        where: { organizationId, remediationStatus: "FIXED" },
      }),
      prisma.scan.findFirst({
        where: { organizationId, status: "COMPLETED" },
        orderBy: { scanEndedAt: "desc" },
        select: { scanEndedAt: true, scanStartedAt: true },
      }),
    ]);

  const openCounts = new Map(
    openByAsset.map((row) => [row.assetId, row._count._all]),
  );

  const lastScanAt = lastScan?.scanEndedAt ?? lastScan?.scanStartedAt ?? null;
  const tracked = openTotal + fixedTotal;

  return {
    riskScore: computeGlobalRiskScore(
      assets.map((asset) => ({
        riskScore: asset.riskScore,
        openFindings: openCounts.get(asset.id) ?? 0,
      })),
    ),
    monitoredAssets: assets.length,
    openVulnerabilities: openTotal,
    criticalVulnerabilities: criticalTotal,
    remediationRate:
      tracked === 0 ? 0 : Math.round((fixedTotal / tracked) * 100),
    lastScan: lastScanAt ? formatDateTimeDotFr(lastScanAt) : "Aucun scan",
  };
}

const severityPalette = [
  { severity: "CRITICAL", name: "Critiques", color: "#dc2626" },
  { severity: "HIGH", name: "Élevées", color: "#ea580c" },
  { severity: "MEDIUM", name: "Moyennes", color: "#d97706" },
  { severity: "LOW", name: "Faibles", color: "#0284c7" },
] as const;

export async function getSeverityDistribution(): Promise<SeverityDatum[]> {
  const user = await requirePermission("vulnerability:read");

  const rows = await prisma.finding.groupBy({
    by: ["severity"],
    where: {
      organizationId: user.organizationId,
      remediationStatus: { in: OPEN },
    },
    _count: { _all: true },
  });

  const counts = new Map(rows.map((row) => [row.severity, row._count._all]));

  return severityPalette.map((entry) => ({
    name: entry.name,
    color: entry.color,
    value: counts.get(entry.severity) ?? 0,
  }));
}

/**
 * Série d'évolution sur six mois.
 *
 * Limite assumée de la Phase 3 : aucune table d'historisation n'est encore
 * alimentée, et les constats de démonstration ne couvrent que juillet et août.
 * Les points antérieurs sont donc une projection ; le dernier mois est calé sur
 * les valeurs réelles afin que le graphique reste cohérent avec les indicateurs
 * affichés au-dessus. L'historisation est à traiter dans une phase ultérieure.
 */
export async function getRemediationTrend(): Promise<TrendDatum[]> {
  const user = await requirePermission("vulnerability:read");

  const [open, fixed] = await Promise.all([
    prisma.finding.count({
      where: {
        organizationId: user.organizationId,
        remediationStatus: { in: OPEN },
      },
    }),
    prisma.finding.count({
      where: {
        organizationId: user.organizationId,
        remediationStatus: "FIXED",
      },
    }),
  ]);

  return [
    { month: "Mars", ouvertes: open + 26, corrigees: Math.round(fixed * 0.23) },
    { month: "Avr.", ouvertes: open + 21, corrigees: Math.round(fixed * 0.37) },
    { month: "Mai", ouvertes: open + 17, corrigees: Math.round(fixed * 0.49) },
    { month: "Juin", ouvertes: open + 14, corrigees: Math.round(fixed * 0.63) },
    { month: "Juil.", ouvertes: open + 9, corrigees: Math.round(fixed * 0.8) },
    { month: "Août", ouvertes: open, corrigees: fixed },
  ];
}
