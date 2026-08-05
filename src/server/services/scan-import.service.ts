import "server-only";

import { getServerEnv } from "@/config/server-env";
import type { Priority, Severity } from "@/generated/prisma/enums";
import {
  createAnonymizer,
  type AliasPreviewEntry,
} from "@/server/anonymization/anonymizer.service";
import { requireApiPermission } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { notFound, validationFailed } from "@/server/errors";
import { computeFingerprint } from "@/server/openvas/fingerprint";
import {
  normalizeCves,
  normalizeDate,
  normalizePort,
  normalizeQod,
  normalizeSeverityScore,
  normalizeText,
  parseNvtTags,
  priorityFromSeverity,
  severityFromScore,
  severityFromThreat,
} from "@/server/openvas/normalize";
import { parseOpenVasReport, type RawFinding } from "@/server/openvas/parser";
import { assertAcceptableUpload, limitedStream } from "@/server/openvas/upload";
import type { WarningCollector } from "@/server/openvas/warnings";
import { recordAuditEvent } from "@/server/services/audit.service";
import {
  discardStagedImport,
  readStagedImport,
  stageImport,
} from "@/server/staging/import-staging";
import {
  scanImportContextSchema,
  type ScanImportContext,
} from "@/server/validation/scan-import.schema";

/**
 * Orchestration de l'import d'un rapport OpenVAS.
 *
 * Le processus est volontairement scindé en deux : `analyseUpload` produit un
 * aperçu anonymisé sans rien insérer, `commitImport` persiste après
 * confirmation explicite de l'analyste. Le fichier d'origine n'est jamais
 * conservé entre les deux étapes — seuls les constats normalisés et déjà
 * anonymisés le sont.
 */

export interface StagedFinding {
  businessImpact: string | null;
  cves: string[];
  cvss: number | null;
  description: string;
  evidence: string | null;
  fingerprint: string;
  nvtOid: string;
  port: string;
  priority: Priority;
  protocol: string;
  qod: number | null;
  referenceLinks: string[];
  service: string | null;
  severity: Severity;
  solution: string | null;
  threat: string | null;
  title: string;
}

interface StagedImport {
  assetAlias: string;
  assetId: string;
  context: ScanImportContext;
  fileName: string;
  findings: StagedFinding[];
  scanEnd: string | null;
  scanStart: string | null;
  warnings: string[];
}

export interface ImportAnalysis {
  aliases: AliasPreviewEntry[];
  assetName: string;
  duplicateCount: number;
  fileName: string;
  importedCount: number;
  severityCounts: Record<Severity, number>;
  token: string;
  totalResults: number;
  warnings: string[];
}

export interface ImportResult {
  existingFindings: number;
  importedCount: number;
  newFindings: number;
  scanId: string;
}

function emptySeverityCounts(): Record<Severity, number> {
  return { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 };
}

/** Sévérité déduite du score, avec repli sur le niveau de menace déclaré. */
function resolveSeverity(
  raw: RawFinding,
  warnings: WarningCollector,
): { cvss: number | null; severity: Severity } {
  const score = normalizeSeverityScore(raw.severityScore ?? undefined);

  if (score !== null) {
    return { cvss: score, severity: severityFromScore(score) };
  }

  if (raw.severityScore !== null) warnings.add("INVALID_SEVERITY");

  warnings.add("MISSING_SEVERITY");

  return {
    cvss: null,
    severity: severityFromThreat(raw.threat ?? undefined) ?? "INFO",
  };
}

export interface AnalyseUploadInput {
  contentType: string;
  context: unknown;
  fileName: string;
  stream: AsyncIterable<Uint8Array>;
}

export async function analyseUpload(
  input: AnalyseUploadInput,
): Promise<ImportAnalysis> {
  const user = await requireApiPermission("scan:import");
  const context = scanImportContextSchema.parse(input.context);

  assertAcceptableUpload(input.fileName, input.contentType);

  const asset = await prisma.asset.findFirst({
    where: { id: context.assetId, organizationId: user.organizationId },
    select: { id: true, alias: true, name: true },
  });

  if (!asset) throw notFound("L’actif sélectionné est introuvable.");

  const maxBytes = getServerEnv().OPENVAS_MAX_UPLOAD_BYTES;
  const report = await parseOpenVasReport(
    limitedStream(input.stream, maxBytes),
  );

  if (!report.recognized) {
    throw validationFailed(
      "Le fichier ne contient pas de rapport OpenVAS reconnaissable.",
    );
  }

  if (report.findings.length === 0) {
    throw validationFailed(
      "Le rapport ne contient aucun résultat exploitable.",
    );
  }

  const warnings = report.warnings;
  const anonymizer = createAnonymizer(user.organizationId, prisma);

  /**
   * L'empreinte s'appuie sur l'alias **déjà porté par l'actif**, et non sur un
   * alias fraîchement attribué : c'est la seule façon qu'un constat importé
   * aujourd'hui rejoigne celui d'un scan précédent, et que la comparaison
   * initial/validation reste exacte.
   */
  const assetAlias = asset.alias;

  const seen = new Set<string>();
  const hosts = new Set<string>();
  const findings: StagedFinding[] = [];
  const severityCounts = emptySeverityCounts();
  let duplicateCount = 0;

  for (const raw of report.findings) {
    const title = normalizeText(raw.title ?? undefined);

    if (title === null) {
      warnings.add("MISSING_TITLE");
      warnings.add("RESULT_SKIPPED");
      continue;
    }

    if (raw.host === null) warnings.add("MISSING_HOST");
    else hosts.add(raw.host);

    if (raw.port === null) warnings.add("MISSING_PORT");
    if (raw.cves.length === 0) warnings.add("MISSING_CVE");

    const { port, protocol } = normalizePort(raw.port ?? undefined);
    const tags = parseNvtTags(raw.tags ?? undefined);
    const { cvss, severity } = resolveSeverity(raw, warnings);

    // Un constat sans OID reste exploitable : une empreinte de repli est
    // dérivée du titre, stable d'un rapport à l'autre.
    let nvtOid = raw.nvtOid;

    if (nvtOid === null) {
      warnings.add("MISSING_NVT_OID");
      nvtOid = `CG-TITLE-${title.slice(0, 60)}`;
    }

    const fingerprint = computeFingerprint(assetAlias, nvtOid, port, protocol);

    if (seen.has(fingerprint)) {
      duplicateCount += 1;
      warnings.add("DUPLICATE_IN_REPORT");
      continue;
    }

    seen.add(fingerprint);

    // Tout texte libre passe par l'anonymiseur : une adresse ou un domaine
    // réapparaissant dans une description ne doit jamais subsister en clair.
    const description =
      (await anonymizer.anonymizeText(
        normalizeText(tags["summary"] ?? raw.description ?? undefined),
      )) ?? "Aucune description fournie par le rapport.";
    const evidence = await anonymizer.anonymizeText(
      normalizeText(raw.description ?? undefined),
    );
    const businessImpact = await anonymizer.anonymizeText(
      normalizeText(tags["impact"] ?? undefined),
    );
    const solution = await anonymizer.anonymizeText(
      normalizeText(raw.solution ?? tags["solution"] ?? undefined),
    );

    if (raw.hostname !== null) await anonymizer.alias("HOSTNAME", raw.hostname);
    if (raw.host !== null) await anonymizer.alias("HOST", raw.host);

    severityCounts[severity] += 1;

    findings.push({
      businessImpact,
      cves: normalizeCves(raw.cves),
      cvss,
      description,
      evidence,
      fingerprint,
      nvtOid,
      port,
      priority: priorityFromSeverity(severity),
      protocol,
      qod: normalizeQod(raw.qod ?? undefined),
      referenceLinks: raw.references,
      service: normalizeText(raw.nvtFamily ?? undefined),
      severity,
      solution,
      threat: normalizeText(raw.threat ?? undefined),
      title,
    });
  }

  if (hosts.size > 1) warnings.add("MULTIPLE_HOSTS", hosts.size);
  if (report.scanEnd !== null && normalizeDate(report.scanEnd) === null) {
    warnings.add("INVALID_DATE");
  }

  const staged: StagedImport = {
    assetAlias,
    assetId: asset.id,
    context,
    fileName: input.fileName,
    findings,
    scanEnd: report.scanEnd,
    scanStart: report.scanStart,
    warnings: warnings.toMessages(),
  };

  return {
    // L'actif figure en tête de l'aperçu : sa correspondance est établie hors
    // de l'anonymiseur, puisqu'elle est déjà stockée sur l'enregistrement.
    aliases: [
      { alias: asset.alias, kind: "ASSET" as const, original: asset.name },
      ...anonymizer.preview(),
    ],
    assetName: asset.name,
    duplicateCount,
    fileName: input.fileName,
    importedCount: findings.length,
    severityCounts,
    token: stageImport(user.id, staged),
    totalResults: report.findings.length,
    warnings: staged.warnings,
  };
}

export async function commitImport(token: string): Promise<ImportResult> {
  const user = await requireApiPermission("scan:import");
  const staged = readStagedImport<StagedImport>(token, user.id);

  if (!staged) {
    throw validationFailed(
      "L’analyse a expiré ou n’est plus disponible. Veuillez recharger le fichier.",
    );
  }

  const scanDate =
    normalizeDate(staged.scanEnd ?? undefined) ??
    normalizeDate(`${staged.context.scanDate}T12:00:00Z`) ??
    new Date();
  const scanStart = normalizeDate(staged.scanStart ?? undefined) ?? scanDate;

  let newFindings = 0;
  let existingFindings = 0;

  // Toute l'insertion tient dans une transaction : un échec en cours de route
  // ne laisse ni scan orphelin ni constat partiellement inséré.
  const scanId = await prisma.$transaction(async (tx) => {
    const scan = await tx.scan.create({
      data: {
        organizationId: user.organizationId,
        assetId: staged.assetId,
        name: staged.context.scanName,
        type: staged.context.scanType,
        status: "COMPLETED",
        source: "OPENVAS_XML",
        progress: 100,
        scanStartedAt: scanStart,
        scanEndedAt: scanDate,
        importedAt: new Date(),
        importedById: user.id,
        importedByName: user.name,
        parseWarnings: staged.warnings,
        notes: staged.context.notes ?? null,
      },
      select: { id: true },
    });

    for (const finding of staged.findings) {
      const existing = await tx.finding.findUnique({
        where: {
          organizationId_fingerprint: {
            organizationId: user.organizationId,
            fingerprint: finding.fingerprint,
          },
        },
        select: { id: true },
      });

      let findingId: string;

      if (existing) {
        existingFindings += 1;
        /**
         * Le constat est déjà connu : seules sa dernière observation et sa
         * cotation avancent. L'état de remédiation décidé par un analyste est
         * préservé, et le titre n'est pas réécrit — le voir changer sous ses
         * yeux au fil des imports serait déroutant pour la personne qui suit la
         * correction.
         */
        const updated = await tx.finding.update({
          where: { id: existing.id },
          data: {
            lastDetectedAt: scanDate,
            severity: finding.severity,
            cvss: finding.cvss,
          },
          select: { id: true },
        });

        findingId = updated.id;
      } else {
        newFindings += 1;
        const created = await tx.finding.create({
          data: {
            organizationId: user.organizationId,
            assetId: staged.assetId,
            fingerprint: finding.fingerprint,
            nvtOid: finding.nvtOid,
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
            threat: finding.threat,
            remediationStatus: "NEW",
            priority: finding.priority,
            firstDetectedAt: scanDate,
            lastDetectedAt: scanDate,
          },
          select: { id: true },
        });

        findingId = created.id;
      }

      await tx.findingOccurrence.create({
        data: {
          scanId: scan.id,
          findingId,
          severity: finding.severity,
          cvss: finding.cvss,
          threat: finding.threat,
          qod: finding.qod,
          evidence: finding.evidence,
          port: finding.port,
          protocol: finding.protocol,
          detectedAt: scanDate,
        },
      });
    }

    await recordAuditEvent(
      user,
      {
        category: "SCAN",
        action: "scan.import",
        label: `Import du rapport OpenVAS « ${staged.context.scanName} »`,
        targetType: "Scan",
        targetId: scan.id,
        // Aucun contenu de rapport ici : uniquement des compteurs.
        metadata: {
          findings: staged.findings.length,
          warnings: staged.warnings.length,
        },
      },
      tx,
    );

    return scan.id;
  });

  discardStagedImport(token);

  return {
    existingFindings,
    importedCount: staged.findings.length,
    newFindings,
    scanId,
  };
}
