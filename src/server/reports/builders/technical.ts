import { scanRiskScore } from "@/server/comparison/risk";
import {
  identificationSection,
  kindSubtitles,
  optionalScore,
  optionalText,
  type ReportContext,
  type ReportFinding,
} from "@/server/reports/builders/shared";
import {
  closingSections,
  distributionOf,
  reportKindLabels,
  severityLabels,
  severityOrder,
  type ReportSection,
  type ReportSnapshot,
  SNAPSHOT_VERSION,
} from "@/server/reports/snapshot";

/**
 * Rapport technique de vulnérabilités.
 *
 * Destiné à une équipe qui va corriger : chaque constat y figure en entier,
 * avec sa preuve, ses références et sa solution. Le contenu produit par un
 * modèle de langage y est repris tel quel, mais dans un bloc distinct et
 * explicitement étiqueté — un lecteur ne doit jamais pouvoir le confondre avec
 * une donnée issue du scan.
 */

export interface TechnicalReportInput {
  context: ReportContext;
  findings: ReportFinding[];
}

/**
 * Nombre de constats détaillés au maximum.
 *
 * Le seuil est fixé par deux contraintes convergentes. D'usage d'abord : une
 * centaine de fiches détaillées dépasse ce qu'une équipe traite dans un cycle,
 * et un document de cette taille n'est plus lu. De coût ensuite : la
 * composition est synchrone, et détailler plusieurs centaines de constats
 * porterait la génération bien au-delà de ce qu'une requête HTTP tolère.
 *
 * Au-delà du seuil, le sommaire demeure exhaustif et une mention signale
 * explicitement la troncature : le lecteur sait ce qu'il ne voit pas, plutôt
 * que de croire le rapport complet.
 */
const MAX_DETAILED_FINDINGS = 75;

const severityRank = new Map(
  severityOrder.map((severity, index) => [severity, index]),
);

export function buildTechnicalReport({
  context,
  findings,
}: TechnicalReportInput): ReportSnapshot {
  const sorted = [...findings].sort((left, right) => {
    const bySeverity =
      (severityRank.get(left.severity) ?? 0) -
      (severityRank.get(right.severity) ?? 0);

    if (bySeverity !== 0) return bySeverity;

    return (right.cvss ?? 0) - (left.cvss ?? 0);
  });

  const detailed = sorted.slice(0, MAX_DETAILED_FINDINGS);
  const truncatedCount = sorted.length - detailed.length;
  const hasAiContent = detailed.some(({ aiContent }) => aiContent !== null);
  const severities = sorted.map(({ severity }) => severity);

  const sections: ReportSection[] = [
    { kind: "heading", level: 1, text: "Identification" },
    identificationSection(context),

    { kind: "heading", level: 1, text: "Synthèse technique" },
    {
      kind: "paragraph",
      text:
        sorted.length === 0
          ? "Aucun constat ouvert n’a été retenu sur ce périmètre. Le corps du " +
            "rapport est donc vide, ce qui constitue en soi un résultat."
          : `Ce rapport détaille ${sorted.length} constat(s), classés par sévérité ` +
            "décroissante puis par score CVSS. Chaque fiche comporte le détail " +
            "technique, la preuve retenue par le scanner lorsqu’elle est " +
            "disponible, et la correction recommandée.",
    },
    {
      kind: "metrics",
      items: [
        { label: "Constats", value: String(sorted.length) },
        { label: "Score de risque", value: `${scanRiskScore(severities)}/100` },
        {
          label: "Constats détaillés",
          value: String(detailed.length),
          hint:
            truncatedCount > 0
              ? `${truncatedCount} non détaillé(s)`
              : undefined,
        },
      ],
    },
    {
      kind: "distribution",
      title: "Répartition par sévérité",
      slices: distributionOf(severities),
    },
  ];

  if (truncatedCount > 0) {
    sections.push({
      kind: "notice",
      tone: "warning",
      text:
        `Rapport tronqué — ${sorted.length} constats ont été retenus, mais seuls ` +
        `les ${MAX_DETAILED_FINDINGS} plus graves sont détaillés ci-après. Le ` +
        "sommaire reste exhaustif. Restreignez le périmètre pour obtenir le " +
        `détail des ${truncatedCount} constat(s) restant(s).`,
    });
  }

  sections.push(
    { kind: "pageBreak" },
    { kind: "heading", level: 1, text: "Sommaire des constats" },
    {
      kind: "table",
      emptyLabel: "Aucun constat à détailler.",
      columns: [
        { label: "Sévérité", width: 14 },
        { label: "Constat", width: 40 },
        { label: "Actif", width: 18 },
        { label: "Port", width: 12 },
        { label: "CVSS", width: 8, align: "right" },
        { label: "État", width: 8 },
      ],
      rows: sorted.map((finding) => ({
        severity: finding.severity,
        cells: [
          severityLabels[finding.severity],
          finding.title,
          finding.assetLabel,
          `${finding.port}/${finding.protocol}`,
          optionalScore(finding.cvss),
          finding.statusLabel,
        ],
      })),
    },
  );

  if (detailed.length > 0) {
    sections.push(
      { kind: "pageBreak" },
      { kind: "heading", level: 1, text: "Détail des constats" },
    );
  }

  for (const finding of detailed) {
    sections.push({
      kind: "finding",
      severity: finding.severity,
      title: finding.title,
      details: [
        { term: "Sévérité", value: severityLabels[finding.severity] },
        { term: "Score CVSS", value: optionalScore(finding.cvss) },
        { term: "Actif", value: finding.assetLabel },
        {
          term: "Port / protocole",
          value: `${finding.port}/${finding.protocol}`,
        },
        { term: "Service", value: optionalText(finding.service) },
        {
          term: "Références CVE",
          value: finding.cves.length > 0 ? finding.cves.join(", ") : "—",
        },
        {
          term: "Fiabilité (QoD)",
          value: finding.qod === null ? "—" : `${finding.qod} %`,
        },
        { term: "État de traitement", value: finding.statusLabel },
      ],
      paragraphs: [
        { term: "Description", value: finding.description },
        { term: "Preuve", value: optionalText(finding.evidence) },
        { term: "Impact métier", value: optionalText(finding.businessImpact) },
        {
          term: "Correction recommandée",
          value: optionalText(finding.solution),
        },
      ],
    });

    if (finding.aiContent !== null) {
      sections.push({
        kind: "ai",
        humanValidated: finding.aiContent.humanValidated,
        paragraphs: finding.aiContent.paragraphs,
        provider: finding.aiContent.provider,
        title: finding.aiContent.title,
      });
    }
  }

  sections.push(
    { kind: "heading", level: 1, text: "Conclusion" },
    {
      kind: "paragraph",
      text:
        sorted.length === 0
          ? "Aucune action corrective n’est requise sur ce périmètre à la date " +
            "de génération."
          : "Les corrections doivent être conduites dans l’ordre de sévérité " +
            "retenu ci-dessus. Chaque correction appliquée doit être confirmée " +
            "par un scan de validation : c’est la comparaison entre le scan " +
            "initial et ce scan de validation qui atteste de la disparition " +
            "effective du constat, et non la clôture d’une tâche.",
    },
    ...closingSections(hasAiContent),
  );

  return {
    anonymised: context.anonymised,
    version: SNAPSHOT_VERSION,
    header: {
      assetLabel: context.assetLabel,
      authorLabel: context.authorLabel,
      generatedAtIso: context.generatedAt.toISOString(),
      kind: "TECHNICAL",
      organizationName: context.organizationName,
      scopeLabel: context.scopeLabel,
      subtitle: kindSubtitles.TECHNICAL,
      title: reportKindLabels.TECHNICAL,
    },
    sections,
  };
}
