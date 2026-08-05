import "server-only";

import type { Asset } from "@/domain/types";
import { formatDateTimeFr } from "@/lib/format";
import { requirePermission } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import {
  OPEN_REMEDIATION_STATUSES,
  toUiAssetStatus,
  toUiCriticality,
} from "@/server/mappers/enums";

/**
 * Les compteurs de constats ne sont pas stockés sur l'actif : ils sont dérivés
 * à la lecture. Une seule agrégation par métrique évite l'effet N+1 tout en
 * garantissant que les chiffres affichés reflètent toujours l'état réel.
 */
async function countFindingsByAsset(
  organizationId: string,
  onlyCritical: boolean,
): Promise<Map<string, number>> {
  const rows = await prisma.finding.groupBy({
    by: ["assetId"],
    where: {
      organizationId,
      remediationStatus: { in: [...OPEN_REMEDIATION_STATUSES] },
      ...(onlyCritical ? { severity: "CRITICAL" as const } : {}),
    },
    _count: { _all: true },
  });

  return new Map(rows.map((row) => [row.assetId, row._count._all]));
}

export async function listAssets(): Promise<Asset[]> {
  const user = await requirePermission("asset:read");

  const [assets, openCounts, criticalCounts] = await Promise.all([
    prisma.asset.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { riskScore: "desc" },
      include: {
        scans: {
          orderBy: { scanStartedAt: "desc" },
          take: 1,
          select: { scanEndedAt: true, scanStartedAt: true },
        },
      },
    }),
    countFindingsByAsset(user.organizationId, false),
    countFindingsByAsset(user.organizationId, true),
  ]);

  return assets.map((asset) => {
    const latestScan = asset.scans[0];
    const lastScanAt = latestScan?.scanEndedAt ?? latestScan?.scanStartedAt;

    return {
      id: asset.id,
      name: asset.name,
      alias: asset.alias,
      ipAlias: asset.ipAlias,
      environment: asset.environment,
      os: asset.os,
      criticality: toUiCriticality(asset.criticality),
      status: toUiAssetStatus(asset.status),
      owner: asset.owner,
      riskScore: asset.riskScore,
      services: asset.services,
      lastScan: lastScanAt ? formatDateTimeFr(lastScanAt) : "Aucun scan",
      openFindings: openCounts.get(asset.id) ?? 0,
      criticalFindings: criticalCounts.get(asset.id) ?? 0,
    };
  });
}
