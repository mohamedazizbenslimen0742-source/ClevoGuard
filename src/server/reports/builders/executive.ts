import { scanRiskScore } from "@/server/comparison/risk";
import {
  identificationSection,
  kindSubtitles,
  optionalScore,
  type ReportContext,
  type ReportFinding,
} from "@/server/reports/builders/shared";
import {
  closingSections,
  distributionOf,
  reportKindLabels,
  severityLabels,
  type ReportSection,
  type ReportSnapshot,
  SNAPSHOT_VERSION,
} from "@/server/reports/snapshot";

/**
 * Rapport exécutif.
 *
 * Destiné à une direction : il répond à « où en sommes-nous, et qu'attend-on de
 * moi », pas à « comment corriger ». Les constats n'y figurent que sous forme
 * d'une liste courte des plus graves, sans détail technique.
 */

export interface ExecutiveReportInput {
  context: ReportContext;
  findings: ReportFinding[];
  fixedCount: number;
  /** Nombre de constats à traiter, tous statuts ouverts confondus. */
  openCount: number;
}

/** Au-delà, une direction ne lit plus : le détail relève du rapport technique. */
const TOP_FINDINGS = 8;

function readRiskLevel(score: number): string {
  if (score >= 75) return "critique";
  if (score >= 50) return "élevé";
  if (score >= 25) return "modéré";

  return "faible";
}

export function buildExecutiveReport({
  context,
  findings,
  fixedCount,
  openCount,
}: ExecutiveReportInput): ReportSnapshot {
  const severities = findings.map(({ severity }) => severity);
  const riskScore = scanRiskScore(severities);
  const distribution = distributionOf(severities);
  const criticalCount = distribution[0]?.count ?? 0;
  const highCount = distribution[1]?.count ?? 0;

  const treated = openCount + fixedCount;
  const remediationRate =
    treated === 0 ? 0 : Math.round((fixedCount / treated) * 100);

  const topFindings = [...findings]
    .sort((left, right) => (right.cvss ?? 0) - (left.cvss ?? 0))
    .slice(0, TOP_FINDINGS);

  const sections: ReportSection[] = [
    { kind: "heading", level: 1, text: "Identification" },
    identificationSection(context),

    { kind: "heading", level: 1, text: "Synthèse exécutive" },
    {
      kind: "paragraph",
      text:
        findings.length === 0
          ? "Aucun constat n’est ouvert sur le périmètre retenu à la date de " +
            "génération. Le niveau d’exposition observé est nul, ce qui ne " +
            "présume pas de l’absence de faiblesse non détectée par le scan."
          : `Le périmètre analysé présente ${findings.length} constat(s) ouvert(s), ` +
            `dont ${criticalCount} de sévérité critique et ${highCount} de sévérité élevée. ` +
            `Le score de risque s’établit à ${riskScore}/100, soit un niveau ${readRiskLevel(riskScore)}. ` +
            `${fixedCount} constat(s) ont été corrigés à ce jour, portant le taux ` +
            `de remédiation à ${remediationRate} %.`,
    },
    {
      kind: "metrics",
      items: [
        {
          label: "Score de risque",
          value: `${riskScore}/100`,
          hint: `Niveau ${readRiskLevel(riskScore)}`,
        },
        {
          label: "Constats ouverts",
          value: String(openCount),
          hint: `${criticalCount} critique(s)`,
        },
        {
          label: "Constats corrigés",
          value: String(fixedCount),
        },
        {
          label: "Taux de remédiation",
          value: `${remediationRate} %`,
          hint: "Corrigés / traités",
        },
      ],
    },

    { kind: "heading", level: 1, text: "Répartition par sévérité" },
    {
      kind: "distribution",
      title: "Constats ouverts par niveau de sévérité",
      slices: distribution,
    },

    { kind: "heading", level: 1, text: "Constats principaux" },
    {
      kind: "paragraph",
      text:
        "Les constats ci-dessous sont classés par score CVSS décroissant. Ils " +
        "concentrent l’essentiel de l’exposition et doivent être traités en " +
        "priorité.",
    },
    {
      kind: "table",
      emptyLabel: "Aucun constat ouvert sur le périmètre retenu.",
      columns: [
        { label: "Sévérité", width: 16 },
        { label: "Constat", width: 44 },
        { label: "Actif", width: 22 },
        { label: "CVSS", width: 9, align: "right" },
        { label: "État", width: 9 },
      ],
      rows: topFindings.map((finding) => ({
        severity: finding.severity,
        cells: [
          severityLabels[finding.severity],
          finding.title,
          finding.assetLabel,
          optionalScore(finding.cvss),
          finding.statusLabel,
        ],
      })),
    },

    { kind: "heading", level: 1, text: "Conclusion" },
    {
      kind: "paragraph",
      text:
        criticalCount > 0
          ? `La présence de ${criticalCount} constat(s) critique(s) appelle une ` +
            "décision à court terme : mobilisation d’une fenêtre de correction " +
            "dédiée, ou acceptation formelle et documentée du risque résiduel. " +
            "En l’absence de l’une ou de l’autre, l’exposition demeure et " +
            "n’est portée par personne."
          : highCount > 0
            ? "Aucun constat critique n’est ouvert. Les constats de sévérité " +
              "élevée doivent néanmoins être planifiés dans le cycle de " +
              "correction courant afin d’éviter leur accumulation."
            : "Le niveau d’exposition observé ne justifie pas de mesure " +
              "exceptionnelle. Le maintien du rythme de scan et du suivi de " +
              "remédiation est la seule action recommandée.",
    },
    ...closingSections(false),
  ];

  return {
    anonymised: context.anonymised,
    version: SNAPSHOT_VERSION,
    header: {
      assetLabel: context.assetLabel,
      authorLabel: context.authorLabel,
      generatedAtIso: context.generatedAt.toISOString(),
      kind: "EXECUTIVE",
      organizationName: context.organizationName,
      scopeLabel: context.scopeLabel,
      subtitle: kindSubtitles.EXECUTIVE,
      title: reportKindLabels.EXECUTIVE,
    },
    sections,
  };
}
