import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type { AuthenticatedUser } from "@/domain/types";
import type { Prisma } from "@/generated/prisma/client";
import { formatDateTimeFr } from "@/lib/format";
import { requireApiPermission, requirePermission } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { notFound, validationFailed } from "@/server/errors";
import { OPEN_REMEDIATION_STATUSES } from "@/server/mappers/enums";
import { buildComparisonReport } from "@/server/reports/builders/comparison";
import { buildExecutiveReport } from "@/server/reports/builders/executive";
import { buildRemediationReport } from "@/server/reports/builders/remediation";
import type {
  ReportComparison,
  ReportContext,
  ReportFinding,
  ReportTask,
} from "@/server/reports/builders/shared";
import { buildTechnicalReport } from "@/server/reports/builders/technical";
import { reportFileName } from "@/server/reports/filename";
import {
  aiAnalysisTypeLabels,
  comparisonOutcomeLabels,
  priorityLabels,
  remediationStatusLabels,
  scanTypeLabels,
  severityShiftLabel,
} from "@/server/reports/labels";
import {
  pdfPageCount,
  renderReportPdf,
  toStorableBytes,
} from "@/server/reports/render";
import {
  reportKindLabels,
  type ReportKind,
  type ReportSnapshot,
} from "@/server/reports/snapshot";
import { recordAuditEvent } from "@/server/services/audit.service";
import type { ReportScopeInput } from "@/server/validation/report.schema";

/**
 * Génération, historique et téléchargement des rapports.
 *
 * Un rapport est un artefact gelé. Le service compose un instantané à partir de
 * l'état courant, le rend en PDF, puis enregistre les deux. Régénérer ajoute
 * une ligne à l'historique au lieu d'en écraser une : deux lecteurs qui citent
 * « le rapport du 5 août » désignent nécessairement le même document.
 *
 * Aucun identifiant technique ne franchit la frontière du document : les lignes
 * Prisma sont converties en libellés avant d'atteindre un constructeur, lequel
 * ne connaît donc jamais un `cuid`.
 */

export interface ReportHistoryEntry {
  anonymised: boolean;
  createdAtLabel: string;
  errorMessage: string | null;
  fileName: string | null;
  generatedByLabel: string;
  id: string;
  kind: ReportKind;
  kindLabel: string;
  pageCount: number | null;
  scopeLabel: string;
  sizeLabel: string | null;
  status: "QUEUED" | "READY" | "FAILED";
  title: string;
}

export interface ReportScopeOption {
  assetId: string | null;
  label: string;
  value: string;
}

/** Taille lisible : un rapport se compte en kilo-octets, pas en octets. */
function sizeLabel(bytes: number | null): string | null {
  if (bytes === null || bytes === 0) return null;

  return `${Math.max(1, Math.round(bytes / 1024))} ko`;
}

function assertKindScope(kind: ReportKind, scope: ReportScopeInput): void {
  if (kind === "COMPARISON" && scope.comparisonId === null) {
    throw validationFailed(
      "Un rapport de validation exige une comparaison enregistrée. Lancez d’abord une comparaison entre deux scans.",
    );
  }
}

/**
 * Contexte d'entête, commun aux quatre rapports.
 *
 * C'est ici qu'est tranché le mode d'anonymisation : en mode anonymisé, seul
 * l'alias de l'actif circule. Le nom réel n'est pas masqué plus loin dans la
 * chaîne, il n'y entre tout simplement pas.
 */
async function buildContext(
  user: AuthenticatedUser,
  scope: ReportScopeInput,
  generatedAt: Date,
): Promise<{ assetId: string | null; context: ReportContext }> {
  const organization = await prisma.organization.findUnique({
    where: { id: user.organizationId },
    select: { name: true },
  });

  if (!organization) throw notFound("Organisation introuvable.");

  const asset =
    scope.assetId === null
      ? null
      : await prisma.asset.findFirst({
          where: { id: scope.assetId, organizationId: user.organizationId },
          select: { id: true, name: true, alias: true },
        });

  if (scope.assetId !== null && asset === null) {
    throw notFound("L’actif sélectionné est introuvable.");
  }

  const assetLabel =
    asset === null ? null : scope.anonymised ? asset.alias : asset.name;

  // Le dernier scan terminé de l'actif documente le périmètre analysé.
  const scan =
    asset === null
      ? null
      : await prisma.scan.findFirst({
          where: { assetId: asset.id, status: "COMPLETED" },
          orderBy: { scanEndedAt: "desc" },
          select: {
            name: true,
            type: true,
            scanStartedAt: true,
            scanEndedAt: true,
            importedByName: true,
          },
        });

  return {
    assetId: asset?.id ?? null,
    context: {
      anonymised: scope.anonymised,
      assetLabel,
      authorLabel: user.name,
      generatedAt,
      organizationName: organization.name,
      scanMetadata:
        scan === null
          ? null
          : {
              endedAt: scan.scanEndedAt,
              importedBy: scan.importedByName,
              name: scan.name,
              startedAt: scan.scanStartedAt,
              type: scanTypeLabels[scan.type],
            },
      scopeLabel: assetLabel ?? "Ensemble du parc surveillé",
    },
  };
}

interface StoredAnalysis {
  humanValidated: boolean;
  model: string;
  payload: Prisma.JsonValue;
  provider: string;
  type: keyof typeof aiAnalysisTypeLabels;
}

/**
 * Extraction du contenu d'une analyse assistée par IA.
 *
 * La charge stockée est traitée comme une donnée non fiable : seuls les champs
 * textuels reconnus sont repris, et une charge inattendue produit simplement
 * l'absence de section plutôt qu'une erreur de génération. Un rapport ne doit
 * pas échouer parce qu'une analyse ancienne n'a plus la forme attendue.
 */
function readAiContent(
  analysis: StoredAnalysis | null | undefined,
): ReportFinding["aiContent"] {
  if (analysis === null || analysis === undefined) return null;
  if (typeof analysis.payload !== "object" || analysis.payload === null) {
    return null;
  }
  if (Array.isArray(analysis.payload)) return null;

  const payload = analysis.payload as Record<string, unknown>;
  const paragraphs = [
    payload.summary,
    payload.riskExplanation,
    payload.businessImpact,
  ].filter((value): value is string => typeof value === "string");

  if (paragraphs.length === 0) return null;

  return {
    humanValidated: analysis.humanValidated,
    paragraphs,
    provider: `${analysis.provider} · ${analysis.model}`,
    title: aiAnalysisTypeLabels[analysis.type],
  };
}

/** Sélection des constats du périmètre, convertis en données de rapport. */
async function loadFindings(
  organizationId: string,
  scope: ReportScopeInput,
  openOnly: boolean,
): Promise<ReportFinding[]> {
  const findings = await prisma.finding.findMany({
    where: {
      organizationId,
      ...(scope.assetId === null ? {} : { assetId: scope.assetId }),
      ...(openOnly
        ? { remediationStatus: { in: [...OPEN_REMEDIATION_STATUSES] } }
        : {}),
    },
    orderBy: [{ severity: "asc" }, { cvss: "desc" }],
    select: {
      title: true,
      severity: true,
      cvss: true,
      cves: true,
      port: true,
      protocol: true,
      service: true,
      description: true,
      evidence: true,
      businessImpact: true,
      solution: true,
      qod: true,
      remediationStatus: true,
      asset: { select: { name: true, alias: true } },
      aiAnalyses: {
        where: { status: "SUCCEEDED" },
        orderBy: { generatedAt: "desc" },
        take: 1,
        select: {
          type: true,
          provider: true,
          model: true,
          payload: true,
          humanValidated: true,
        },
      },
    },
  });

  return findings.map((finding) => ({
    aiContent: scope.includeAiContent
      ? readAiContent(finding.aiAnalyses[0])
      : null,
    assetLabel: scope.anonymised ? finding.asset.alias : finding.asset.name,
    businessImpact: finding.businessImpact,
    cves: finding.cves,
    cvss: finding.cvss,
    description: finding.description,
    evidence: finding.evidence,
    port: finding.port,
    protocol: finding.protocol,
    qod: finding.qod,
    service: finding.service,
    severity: finding.severity,
    solution: finding.solution,
    statusLabel: remediationStatusLabels[finding.remediationStatus],
    title: finding.title,
  }));
}

async function loadTasks(
  organizationId: string,
  scope: ReportScopeInput,
): Promise<ReportTask[]> {
  const tasks = await prisma.remediationTask.findMany({
    where: {
      organizationId,
      ...(scope.assetId === null
        ? {}
        : { finding: { assetId: scope.assetId } }),
    },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
    select: {
      title: true,
      ownerLabel: true,
      priority: true,
      status: true,
      dueDate: true,
      finding: {
        select: {
          title: true,
          severity: true,
          asset: { select: { name: true, alias: true } },
        },
      },
      _count: { select: { comments: true } },
      statusHistory: {
        orderBy: { changedAt: "desc" },
        take: 1,
        select: { changedAt: true },
      },
    },
  });

  return tasks.map((task) => ({
    assetLabel: scope.anonymised
      ? task.finding.asset.alias
      : task.finding.asset.name,
    commentCount: task._count.comments,
    dueDate: task.dueDate,
    findingTitle: task.finding.title,
    lastChangeAt: task.statusHistory[0]?.changedAt ?? null,
    ownerLabel: task.ownerLabel,
    priorityLabel: priorityLabels[task.priority],
    severity: task.finding.severity,
    statusLabel: remediationStatusLabels[task.status],
    title: task.title,
  }));
}

async function loadComparison(
  organizationId: string,
  comparisonId: string,
  anonymised: boolean,
): Promise<ReportComparison> {
  const comparison = await prisma.scanComparison.findFirst({
    where: { id: comparisonId, organizationId },
    include: {
      items: { orderBy: [{ outcome: "asc" }, { severity: "asc" }] },
      baselineScan: {
        select: { name: true, scanEndedAt: true, scanStartedAt: true },
      },
      validationScan: {
        select: { name: true, scanEndedAt: true, scanStartedAt: true },
      },
    },
  });

  if (!comparison) {
    throw notFound("La comparaison sélectionnée est introuvable.");
  }

  const assetIds = comparison.items
    .map(({ assetId }) => assetId)
    .filter((value): value is string => value !== null);

  const assets = await prisma.asset.findMany({
    where: { id: { in: assetIds } },
    select: { id: true, name: true, alias: true },
  });

  const assetLabels = new Map(
    assets.map((asset) => [asset.id, anonymised ? asset.alias : asset.name]),
  );

  const scanDate = (endedAt: Date | null, startedAt: Date | null): string => {
    if (endedAt !== null) return formatDateTimeFr(endedAt);
    if (startedAt !== null) return formatDateTimeFr(startedAt);

    return "—";
  };

  return {
    baselineDate: scanDate(
      comparison.baselineScan.scanEndedAt,
      comparison.baselineScan.scanStartedAt,
    ),
    baselineName: comparison.baselineScan.name,
    fixedCount: comparison.fixedCount,
    items: comparison.items.map((item) => ({
      assetLabel:
        item.assetId === null
          ? "—"
          : (assetLabels.get(item.assetId) ?? "Actif retiré"),
      cvssAfter: item.cvssAfter,
      cvssBefore: item.cvssBefore,
      outcomeLabel: comparisonOutcomeLabels[item.outcome],
      severity: item.severity,
      shiftLabel: severityShiftLabel(item.severityShift),
      title: item.title,
    })),
    newCount: comparison.newCount,
    persistentCount: comparison.persistentCount,
    remediationRate: Math.round(comparison.remediationRate),
    riskScoreAfter: comparison.riskScoreAfter,
    riskScoreBefore: comparison.riskScoreBefore,
    validationDate: scanDate(
      comparison.validationScan.scanEndedAt,
      comparison.validationScan.scanStartedAt,
    ),
    validationName: comparison.validationScan.name,
  };
}

/**
 * Compose l'instantané d'un rapport.
 *
 * Partagé par l'aperçu et par la génération : ce que l'utilisateur consulte
 * avant de lancer la production est exactement ce qui sera imprimé, et non une
 * maquette qui pourrait en diverger.
 */
async function composeSnapshot(
  user: AuthenticatedUser,
  kind: ReportKind,
  scope: ReportScopeInput,
  generatedAt: Date,
): Promise<{ assetId: string | null; snapshot: ReportSnapshot }> {
  assertKindScope(kind, scope);

  const { assetId, context } = await buildContext(user, scope, generatedAt);

  if (kind === "EXECUTIVE") {
    const [open, fixedCount] = await Promise.all([
      loadFindings(user.organizationId, scope, true),
      prisma.finding.count({
        where: {
          organizationId: user.organizationId,
          ...(scope.assetId === null ? {} : { assetId: scope.assetId }),
          remediationStatus: "FIXED",
        },
      }),
    ]);

    return {
      assetId,
      snapshot: buildExecutiveReport({
        context,
        findings: open,
        fixedCount,
        openCount: open.length,
      }),
    };
  }

  if (kind === "TECHNICAL") {
    return {
      assetId,
      snapshot: buildTechnicalReport({
        context,
        findings: await loadFindings(user.organizationId, scope, true),
      }),
    };
  }

  if (kind === "REMEDIATION") {
    return {
      assetId,
      snapshot: buildRemediationReport({
        context,
        tasks: await loadTasks(user.organizationId, scope),
      }),
    };
  }

  return {
    assetId,
    snapshot: buildComparisonReport({
      comparison: await loadComparison(
        user.organizationId,
        // `assertKindScope` a déjà garanti la présence de l'identifiant.
        scope.comparisonId ?? "",
        scope.anonymised,
      ),
      context,
    }),
  };
}

/** Aperçu : compose le document sans rien écrire ni produire de PDF. */
export async function previewReport(
  kind: ReportKind,
  scope: ReportScopeInput,
): Promise<ReportSnapshot> {
  const user = await requirePermission("report:read");
  const { snapshot } = await composeSnapshot(user, kind, scope, new Date());

  return snapshot;
}

export interface GeneratedReportResult {
  fileName: string;
  id: string;
  pageCount: number;
}

/**
 * Produit un rapport et l'enregistre.
 *
 * L'écriture n'a lieu qu'une fois le PDF composé : un échec de rendu ne laisse
 * donc pas une ligne « prête » sans fichier. L'échec est lui-même enregistré,
 * car un rapport qui n'a pas pu être produit est une information utile à
 * l'exploitation.
 */
export async function generateReport(
  kind: ReportKind,
  scope: ReportScopeInput,
): Promise<GeneratedReportResult> {
  const user = await requirePermission("report:generate");
  const generatedAt = new Date();

  const { assetId, snapshot } = await composeSnapshot(
    user,
    kind,
    scope,
    generatedAt,
  );

  let pdf: Buffer;

  try {
    pdf = await renderReportPdf(snapshot);
  } catch {
    await prisma.generatedReport.create({
      data: {
        organizationId: user.organizationId,
        type: kind,
        status: "FAILED",
        title: reportKindLabels[kind],
        scope: { ...scope },
        anonymised: scope.anonymised,
        assetId,
        comparisonId: scope.comparisonId,
        generatedById: user.id,
        errorMessage: "La composition du document a échoué.",
      },
    });

    // Aucune trace d'exécution n'est propagée : elle pourrait contenir un
    // fragment du contenu en cours de composition.
    throw validationFailed(
      "La composition du rapport a échoué. Réduisez le périmètre puis réessayez.",
    );
  }

  const fileName = reportFileName({
    discriminator: randomBytes(4).toString("hex"),
    generatedAt,
    kind,
    scopeLabel: snapshot.header.assetLabel,
  });

  const pageCount = pdfPageCount(pdf);

  const report = await prisma.$transaction(async (tx) => {
    const created = await tx.generatedReport.create({
      data: {
        organizationId: user.organizationId,
        type: kind,
        status: "READY",
        title: reportKindLabels[kind],
        scope: { ...scope },
        snapshot: JSON.parse(JSON.stringify(snapshot)) as Prisma.InputJsonValue,
        content: toStorableBytes(pdf),
        checksum: createHash("sha256").update(pdf).digest("hex"),
        fileName,
        pageCount,
        anonymised: scope.anonymised,
        assetId,
        comparisonId: scope.comparisonId,
        generatedById: user.id,
        generatedAt,
      },
      select: { id: true },
    });

    await recordAuditEvent(
      user,
      {
        category: "REPORT",
        action: "report.generate",
        label: `Génération — ${reportKindLabels[kind]} (${snapshot.header.scopeLabel})`,
        targetType: "GeneratedReport",
        targetId: created.id,
        metadata: {
          anonymised: scope.anonymised,
          pages: pageCount,
          bytes: pdf.byteLength,
        },
      },
      tx,
    );

    return created;
  });

  return { fileName, id: report.id, pageCount };
}

/**
 * Régénère un rapport à partir de son périmètre.
 *
 * Une nouvelle ligne est créée : l'ancienne demeure téléchargeable. Un rapport
 * déjà diffusé ne doit jamais changer de contenu sous les pieds de ceux qui
 * l'ont reçu.
 */
export async function regenerateReport(
  reportId: string,
): Promise<GeneratedReportResult> {
  const user = await requirePermission("report:generate");

  const previous = await prisma.generatedReport.findFirst({
    where: { id: reportId, organizationId: user.organizationId },
    select: { type: true, scope: true },
  });

  if (!previous) throw notFound("Le rapport demandé est introuvable.");

  const scope = previous.scope as Partial<ReportScopeInput> | null;

  return generateReport(previous.type, {
    anonymised: scope?.anonymised ?? true,
    assetId: scope?.assetId ?? null,
    comparisonId: scope?.comparisonId ?? null,
    includeAiContent: scope?.includeAiContent ?? false,
  });
}

/** Historique, du plus récent au plus ancien. */
export async function listReports(): Promise<ReportHistoryEntry[]> {
  const user = await requirePermission("report:read");

  const reports = await prisma.generatedReport.findMany({
    where: { organizationId: user.organizationId },
    orderBy: { createdAt: "desc" },
    take: 40,
    select: {
      id: true,
      type: true,
      status: true,
      title: true,
      fileName: true,
      pageCount: true,
      anonymised: true,
      errorMessage: true,
      createdAt: true,
      generatedBy: { select: { name: true } },
      asset: { select: { name: true, alias: true } },
    },
  });

  /*
   * La taille est mesurée en base plutôt qu'en rapatriant les octets : charger
   * quarante PDF pour afficher une colonne « poids » serait absurde.
   */
  const sizes = await prisma.$queryRaw<Array<{ id: string; size: number }>>`
    SELECT id, COALESCE(octet_length(content), 0)::int AS size
    FROM "GeneratedReport"
    WHERE "organizationId" = ${user.organizationId}
  `;

  const sizeById = new Map(sizes.map((row) => [row.id, row.size]));

  return reports.map((report) => ({
    anonymised: report.anonymised,
    createdAtLabel: formatDateTimeFr(report.createdAt),
    errorMessage: report.errorMessage,
    fileName: report.fileName,
    generatedByLabel: report.generatedBy?.name ?? "Compte supprimé",
    id: report.id,
    kind: report.type,
    kindLabel: reportKindLabels[report.type],
    pageCount: report.pageCount,
    scopeLabel:
      report.asset === null
        ? "Ensemble du parc surveillé"
        : report.anonymised
          ? report.asset.alias
          : report.asset.name,
    sizeLabel: sizeLabel(sizeById.get(report.id) ?? null),
    status: report.status,
    title: report.title,
  }));
}

export interface ReportDownload {
  content: Buffer;
  fileName: string;
}

/**
 * Contenu d'un rapport, pour téléchargement.
 *
 * La portée d'organisation est appliquée dans la requête elle-même : un
 * identifiant valide appartenant à une autre organisation est indiscernable
 * d'un identifiant inexistant.
 *
 * Le contrôle passe par la variante « API » du garde : appelée depuis un Route
 * Handler, cette fonction doit répondre 401 ou 403, et non rediriger vers
 * l'écran de connexion comme le ferait une page.
 */
export async function downloadReport(
  reportId: string,
): Promise<ReportDownload> {
  const user = await requireApiPermission("report:read");

  const report = await prisma.generatedReport.findFirst({
    where: { id: reportId, organizationId: user.organizationId },
    select: {
      content: true,
      fileName: true,
      status: true,
      type: true,
      title: true,
    },
  });

  if (!report) throw notFound("Le rapport demandé est introuvable.");

  if (report.status !== "READY" || report.content === null) {
    throw validationFailed(
      "Ce rapport n’a pas de document disponible. Relancez sa génération.",
    );
  }

  await recordAuditEvent(user, {
    category: "REPORT",
    action: "report.download",
    label: `Téléchargement — ${report.title}`,
    targetType: "GeneratedReport",
    targetId: reportId,
  });

  return {
    content: Buffer.from(report.content),
    fileName: report.fileName ?? "clevoguard-rapport.pdf",
  };
}

/** Périmètres proposés à la génération : le parc entier, puis chaque actif. */
export async function listReportScopes(): Promise<ReportScopeOption[]> {
  const user = await requirePermission("report:read");

  const assets = await prisma.asset.findMany({
    where: { organizationId: user.organizationId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return [
    { assetId: null, label: "Ensemble du parc surveillé", value: "all" },
    ...assets.map((asset) => ({
      assetId: asset.id,
      label: asset.name,
      value: asset.id,
    })),
  ];
}

export interface ComparisonOption {
  assetId: string;
  id: string;
  label: string;
}

/** Comparaisons enregistrées, proposées au rapport de validation. */
export async function listReportComparisons(): Promise<ComparisonOption[]> {
  const user = await requirePermission("report:read");

  const comparisons = await prisma.scanComparison.findMany({
    where: { organizationId: user.organizationId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      createdAt: true,
      baselineScan: { select: { name: true, assetId: true } },
      validationScan: { select: { name: true } },
    },
  });

  return comparisons.map((comparison) => ({
    assetId: comparison.baselineScan.assetId,
    id: comparison.id,
    label: `${comparison.baselineScan.name} → ${comparison.validationScan.name}`,
  }));
}
