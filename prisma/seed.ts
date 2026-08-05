import "dotenv/config";

import { randomBytes } from "node:crypto";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/server/auth/password";
import {
  compareScans,
  type ComparableOccurrence,
} from "../src/server/comparison/matcher";
import { scanRiskScore } from "../src/server/comparison/risk";
import { computeFingerprint } from "../src/server/openvas/fingerprint";
import {
  assets,
  auditEvents,
  buildGeneratedFindings,
  comparison,
  heroFindings,
  organization,
  remediationTasks,
  scans,
  users,
  type SeedFinding,
} from "./seed/scenario";

/**
 * Peuplement de démonstration.
 *
 * Le script est idempotent : il peut être relancé sans dupliquer de données.
 * Les mots de passe proviennent exclusivement de variables d'environnement ;
 * aucun secret n'est écrit dans le dépôt. À défaut, un mot de passe aléatoire
 * est généré et affiché une seule fois.
 */

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL est absente. Copier .env.example vers .env avant de lancer le seed.",
  );
}

if (
  process.env.NODE_ENV === "production" &&
  process.env.ALLOW_DESTRUCTIVE_SEED !== "1"
) {
  throw new Error(
    "Refus d'exécuter le seed de démonstration en production. " +
      "Définir ALLOW_DESTRUCTIVE_SEED=1 pour forcer, en connaissance de cause.",
  );
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

/**
 * Retire les scans et constats issus d'imports réels, afin que le seed
 * restitue toujours exactement le scénario de démonstration.
 *
 * Sans ce nettoyage, chaque import effectué depuis l'interface — ou par les
 * tests de bout en bout — décalerait durablement les indicateurs du tableau de
 * bord. Seules les données de démonstration sont concernées : les identifiants
 * du scénario sont explicitement préservés.
 */
async function resetImportedData(
  seededScanIds: string[],
  seededFindingIds: string[],
): Promise<void> {
  // La suppression d'un scan retire ses occurrences en cascade ; celle d'un
  // constat retire également sa tâche de remédiation et ses commentaires.
  const removedScans = await prisma.scan.deleteMany({
    where: {
      organizationId: organization.id,
      id: { notIn: seededScanIds },
    },
  });
  const removedFindings = await prisma.finding.deleteMany({
    where: {
      organizationId: organization.id,
      id: { notIn: seededFindingIds },
    },
  });

  /*
   * Les rapports produits sont eux aussi retirés. Ce sont des artefacts
   * d'exécution : les conserver ferait s'accumuler, à chaque réamorçage, des
   * documents dont le périmètre ne correspond plus aux données remises en
   * place. L'historique repart donc vide, et son état de départ est visible
   * dans l'interface.
   */
  const removedReports = await prisma.generatedReport.deleteMany({
    where: { organizationId: organization.id },
  });

  if (
    removedScans.count > 0 ||
    removedFindings.count > 0 ||
    removedReports.count > 0
  ) {
    console.log(
      `  nettoyage : ${removedScans.count} scan(s), ${removedFindings.count} constat(s) importés et ${removedReports.count} rapport(s) retirés.`,
    );
  }
}

const generatedPasswords: { email: string; password: string }[] = [];

function resolvePassword(envVar: string, email: string): string {
  const provided = process.env[envVar];

  if (provided && provided.trim().length > 0) return provided.trim();

  const generated = `${randomBytes(9).toString("base64url")}!Aa1`;
  generatedPasswords.push({ email, password: generated });

  return generated;
}

async function main(): Promise<void> {
  const findings: SeedFinding[] = [
    ...heroFindings,
    ...buildGeneratedFindings(),
  ];
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));

  await prisma.organization.upsert({
    where: { id: organization.id },
    update: { name: organization.name, slug: organization.slug },
    create: {
      id: organization.id,
      slug: organization.slug,
      name: organization.name,
    },
  });

  await resetImportedData(
    scans.map(({ id }) => id),
    findings.map(({ id }) => id),
  );

  for (const user of users) {
    const passwordHash = await hashPassword(
      resolvePassword(user.passwordEnvVar, user.email),
    );

    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        passwordHash,
        lastSeenAt: user.lastSeenAt,
        failedLoginCount: 0,
        lockedUntil: null,
      },
      create: {
        id: user.id,
        organizationId: organization.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        passwordHash,
        lastSeenAt: user.lastSeenAt,
      },
    });
  }

  for (const asset of assets) {
    await prisma.asset.upsert({
      where: { id: asset.id },
      update: {
        name: asset.name,
        alias: asset.alias,
        ipAlias: asset.ipAlias,
        environment: asset.environment,
        os: asset.os,
        criticality: asset.criticality,
        status: asset.status,
        owner: asset.owner,
        riskScore: asset.riskScore,
        services: asset.services,
      },
      create: {
        id: asset.id,
        organizationId: organization.id,
        name: asset.name,
        alias: asset.alias,
        ipAlias: asset.ipAlias,
        environment: asset.environment,
        os: asset.os,
        criticality: asset.criticality,
        status: asset.status,
        owner: asset.owner,
        riskScore: asset.riskScore,
        services: asset.services,
      },
    });
  }

  for (const scan of scans) {
    const importer = users.find(({ id }) => id === scan.importedById);

    await prisma.scan.upsert({
      where: { id: scan.id },
      update: {
        name: scan.name,
        type: scan.type,
        status: scan.status,
        progress: scan.progress,
        scanStartedAt: scan.scanStartedAt,
        scanEndedAt: scan.scanEndedAt,
        importedAt: scan.importedAt,
        importedById: scan.importedById,
        importedByName: importer?.name ?? "Système",
        durationLabel: scan.durationLabel,
        parseWarnings: scan.parseWarnings,
      },
      create: {
        id: scan.id,
        organizationId: organization.id,
        assetId: scan.assetId,
        name: scan.name,
        type: scan.type,
        status: scan.status,
        progress: scan.progress,
        scanStartedAt: scan.scanStartedAt,
        scanEndedAt: scan.scanEndedAt,
        importedAt: scan.importedAt,
        importedById: scan.importedById,
        importedByName: importer?.name ?? "Système",
        durationLabel: scan.durationLabel,
        parseWarnings: scan.parseWarnings,
      },
    });
  }

  for (const finding of findings) {
    const asset = assetById.get(finding.assetId);
    if (!asset) throw new Error(`Actif inconnu : ${finding.assetId}`);

    const fingerprint = computeFingerprint(
      asset.alias,
      finding.nvtOid,
      finding.port,
      finding.protocol,
    );

    const payload = {
      title: finding.title,
      severity: finding.severity,
      cvss: finding.cvss,
      cves: finding.cves,
      port: finding.port,
      protocol: finding.protocol,
      service: finding.service,
      description: finding.description,
      evidence: finding.evidence,
      businessImpact: finding.businessImpact,
      solution: finding.solution,
      referenceLinks: finding.referenceLinks,
      qod: finding.qod,
      remediationStatus: finding.status,
      priority: finding.priority,
      firstDetectedAt: finding.firstDetectedAt,
      lastDetectedAt: finding.lastDetectedAt,
    };

    await prisma.finding.upsert({
      where: { id: finding.id },
      update: { ...payload, fingerprint, nvtOid: finding.nvtOid },
      create: {
        id: finding.id,
        organizationId: organization.id,
        assetId: finding.assetId,
        fingerprint,
        nvtOid: finding.nvtOid,
        ...payload,
      },
    });
  }

  // Les occurrences sont entièrement reconstruites : elles dérivent du scénario
  // et n'ont pas de valeur propre à préserver entre deux exécutions.
  await prisma.findingOccurrence.deleteMany({
    where: { scan: { organizationId: organization.id } },
  });

  await prisma.findingOccurrence.createMany({
    data: findings.flatMap((finding) =>
      finding.scanIds.map((scanId) => {
        const scan = scans.find(({ id }) => id === scanId);

        return {
          scanId,
          findingId: finding.id,
          severity: finding.severity,
          cvss: finding.cvss,
          qod: finding.qod,
          evidence: finding.evidence,
          port: finding.port,
          protocol: finding.protocol,
          detectedAt: scan?.scanEndedAt ?? scan?.scanStartedAt ?? new Date(),
        };
      }),
    ),
  });

  for (const task of remediationTasks) {
    await prisma.remediationTask.upsert({
      where: { id: task.id },
      update: {
        title: task.title,
        ownerId: task.ownerId,
        ownerLabel: task.ownerLabel,
        priority: task.priority,
        status: task.status,
        dueDate: task.dueDate,
        notes: task.notes,
        closedAt: task.status === "FIXED" ? task.dueDate : null,
      },
      create: {
        id: task.id,
        organizationId: organization.id,
        findingId: task.findingId,
        title: task.title,
        ownerId: task.ownerId,
        ownerLabel: task.ownerLabel,
        priority: task.priority,
        status: task.status,
        dueDate: task.dueDate,
        notes: task.notes,
        closedAt: task.status === "FIXED" ? task.dueDate : null,
      },
    });

    await prisma.remediationComment.deleteMany({
      where: { taskId: task.id, isSystem: true },
    });

    await prisma.remediationComment.createMany({
      data: task.comments.map((comment) => ({
        taskId: task.id,
        authorId: users.find(({ name }) => name === comment.author)?.id ?? null,
        authorLabel: comment.author,
        body: comment.body,
        isSystem: true,
        createdAt: comment.at,
      })),
    });
  }

  // Comparaison initial / validation, déduite des occurrences du scénario.
  const vps173Findings = findings.filter(
    ({ assetId }) => assetId === "asset-vps-173",
  );

  /**
   * La comparaison amorcée est produite par l'algorithme de production, et non
   * par une logique parallèle propre au seed. Recalculer la même paire depuis
   * l'interface aboutit donc exactement aux mêmes chiffres : la donnée de
   * démonstration ne peut pas diverger de la donnée réelle.
   */
  function occurrencesOf(scanId: string): ComparableOccurrence[] {
    return vps173Findings
      .filter(({ scanIds }) => scanIds.includes(scanId))
      .map((finding) => ({
        assetId: finding.assetId,
        cvss: finding.cvss,
        findingId: finding.id,
        severity: finding.severity,
        title: finding.title,
      }));
  }

  const baselineOccurrences = occurrencesOf(comparison.baselineScanId);
  const validationOccurrences = occurrencesOf(comparison.validationScanId);

  const summary = compareScans(baselineOccurrences, validationOccurrences);
  const riskScoreBefore = scanRiskScore(
    baselineOccurrences.map(({ severity }) => severity),
  );
  const riskScoreAfter = scanRiskScore(
    validationOccurrences.map(({ severity }) => severity),
  );

  const comparisonCounters = {
    fixedCount: summary.fixedCount,
    newCount: summary.newCount,
    persistentCount: summary.persistentCount,
    remediationRate: summary.remediationRate,
    riskScoreAfter,
    riskScoreBefore,
  };

  await prisma.scanComparison.upsert({
    where: { id: comparison.id },
    update: comparisonCounters,
    create: {
      id: comparison.id,
      organizationId: organization.id,
      baselineScanId: comparison.baselineScanId,
      validationScanId: comparison.validationScanId,
      generatedById: comparison.generatedById,
      ...comparisonCounters,
    },
  });

  await prisma.scanComparisonItem.deleteMany({
    where: { comparisonId: comparison.id },
  });

  await prisma.scanComparisonItem.createMany({
    data: summary.items.map((item) => ({
      comparisonId: comparison.id,
      findingId: item.findingId,
      assetId: item.assetId,
      title: item.title,
      severity: item.severity,
      outcome: item.outcome,
      cvssBefore: item.cvssBefore,
      cvssAfter: item.cvssAfter,
    })),
  });

  // Le journal d'audit n'est amorcé que s'il est vide : les événements produits
  // par l'usage réel de l'application ne doivent jamais être effacés.
  const existingAuditCount = await prisma.auditEvent.count({
    where: { organizationId: organization.id },
  });

  if (existingAuditCount === 0) {
    await prisma.auditEvent.createMany({
      data: auditEvents.map((event) => ({
        organizationId: organization.id,
        actorId: event.actorId,
        actorLabel: event.actorLabel,
        category: event.category,
        action: event.action,
        label: event.label,
        createdAt: event.at,
      })),
    });
  }

  await reportSummary(findings.length, comparisonCounters);
}

async function reportSummary(
  findingCount: number,
  comparisonCounts: {
    fixedCount: number;
    newCount: number;
    persistentCount: number;
  },
): Promise<void> {
  const openStatuses = [
    "NEW",
    "ANALYSIS",
    "TO_FIX",
    "IN_PROGRESS",
    "ACCEPTED",
  ] as const;

  const open = await prisma.finding.count({
    where: {
      organizationId: organization.id,
      remediationStatus: { in: [...openStatuses] },
    },
  });
  const fixed = await prisma.finding.count({
    where: { organizationId: organization.id, remediationStatus: "FIXED" },
  });
  const critical = await prisma.finding.count({
    where: {
      organizationId: organization.id,
      severity: "CRITICAL",
      remediationStatus: { in: [...openStatuses] },
    },
  });
  const occurrences = await prisma.findingOccurrence.count();

  console.log("\nJeu de démonstration ClevoGuard en place :");
  console.log(`  organisation        : ${organization.name}`);
  console.log(`  utilisateurs        : ${users.length}`);
  console.log(`  actifs              : ${assets.length}`);
  console.log(`  scans               : ${scans.length}`);
  console.log(`  constats            : ${findingCount}`);
  console.log(`    dont ouverts      : ${open}`);
  console.log(`    dont critiques    : ${critical}`);
  console.log(`    dont corrigés     : ${fixed}`);
  console.log(`  occurrences         : ${occurrences}`);
  console.log(
    `  taux de remédiation : ${Math.round((fixed / (open + fixed)) * 100)} %`,
  );
  console.log(
    `  comparaison         : ${comparisonCounts.fixedCount} corrigées · ${comparisonCounts.persistentCount} persistantes · ${comparisonCounts.newCount} nouvelles`,
  );

  if (generatedPasswords.length > 0) {
    console.log(
      "\n  Mots de passe générés (DÉVELOPPEMENT UNIQUEMENT, affichés une seule fois) :",
    );
    for (const entry of generatedPasswords) {
      console.log(`    ${entry.email} → ${entry.password}`);
    }
    console.log(
      "  Renseigner SEED_ADMIN_PASSWORD / SEED_ANALYST_PASSWORD / SEED_VIEWER_PASSWORD",
    );
    console.log("  dans .env pour obtenir des identifiants stables.\n");
  } else {
    console.log(
      "\n  Mots de passe issus des variables SEED_*_PASSWORD de l'environnement.\n",
    );
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
