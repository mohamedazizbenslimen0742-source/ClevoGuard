import {
  identificationSection,
  kindSubtitles,
  optionalScore,
  type ReportComparison,
  type ReportComparisonItem,
  type ReportContext,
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
 * Rapport initial contre validation.
 *
 * Il atteste de l'effet réel des corrections. Les chiffres ne sont pas
 * recalculés ici : ils sont repris de la comparaison déjà persistée, afin que
 * le rapport et l'écran de comparaison ne puissent jamais raconter deux
 * histoires différentes de la même paire de scans.
 */

export interface ComparisonReportInput {
  comparison: ReportComparison;
  context: ReportContext;
}

function sectionForOutcome(
  title: string,
  emptyLabel: string,
  items: ReportComparisonItem[],
): ReportSection {
  return {
    kind: "table",
    title,
    emptyLabel,
    columns: [
      { label: "Sévérité", width: 14 },
      { label: "Constat", width: 40 },
      { label: "Actif", width: 18 },
      { label: "CVSS avant", width: 14, align: "right" },
      { label: "CVSS après", width: 14, align: "right" },
    ],
    rows: items.map((item) => ({
      severity: item.severity,
      cells: [
        severityLabels[item.severity],
        item.title,
        item.assetLabel,
        optionalScore(item.cvssBefore),
        optionalScore(item.cvssAfter),
      ],
    })),
  };
}

export function buildComparisonReport({
  comparison,
  context,
}: ComparisonReportInput): ReportSnapshot {
  const fixed = comparison.items.filter(
    ({ outcomeLabel }) => outcomeLabel === "Corrigée",
  );
  const persistent = comparison.items.filter(
    ({ outcomeLabel }) => outcomeLabel === "Persistante",
  );
  const added = comparison.items.filter(
    ({ outcomeLabel }) => outcomeLabel === "Nouvelle",
  );

  const riskDelta = comparison.riskScoreAfter - comparison.riskScoreBefore;
  const shifted = comparison.items.filter(
    ({ shiftLabel }) => shiftLabel !== "Inchangée",
  );

  const sections: ReportSection[] = [
    { kind: "heading", level: 1, text: "Identification" },
    identificationSection(context),
    {
      kind: "definitions",
      items: [
        {
          term: "Scan initial",
          value: `${comparison.baselineName} · ${comparison.baselineDate}`,
        },
        {
          term: "Scan de validation",
          value: `${comparison.validationName} · ${comparison.validationDate}`,
        },
      ],
    },

    { kind: "heading", level: 1, text: "Synthèse de la validation" },
    {
      kind: "paragraph",
      text:
        `Sur les ${comparison.fixedCount + comparison.persistentCount} constat(s) ` +
        `observés lors du scan initial, ${comparison.fixedCount} ont disparu et ` +
        `${comparison.persistentCount} demeurent, soit un taux de remédiation de ` +
        `${comparison.remediationRate} %. ` +
        (comparison.newCount > 0
          ? `${comparison.newCount} constat(s) sont apparus depuis, et ne sont pas ` +
            "comptabilisés dans ce taux : ils traduisent une dérive du " +
            "périmètre et non un échec de correction."
          : "Aucun constat nouveau n’est apparu entre les deux scans."),
    },
    {
      kind: "metrics",
      items: [
        { label: "Corrigés", value: String(comparison.fixedCount) },
        { label: "Persistants", value: String(comparison.persistentCount) },
        { label: "Nouveaux", value: String(comparison.newCount) },
        {
          label: "Taux de remédiation",
          value: `${comparison.remediationRate} %`,
          hint: "Corrigés / (corrigés + persistants)",
        },
        {
          label: "Score de risque",
          value: `${comparison.riskScoreBefore} → ${comparison.riskScoreAfter}`,
          hint:
            riskDelta === 0
              ? "Stable"
              : riskDelta < 0
                ? `En baisse de ${Math.abs(riskDelta)} point(s)`
                : `En hausse de ${riskDelta} point(s)`,
        },
      ],
    },
    {
      kind: "distribution",
      title: "Répartition des constats persistants et nouveaux",
      slices: distributionOf(
        [...persistent, ...added].map(({ severity }) => severity),
      ),
    },

    { kind: "heading", level: 1, text: "Méthode de rapprochement" },
    {
      kind: "paragraph",
      text:
        "Le rapprochement entre les deux scans n’utilise jamais le titre du " +
        "constat. Il repose sur une empreinte stable — alias de l’actif, OID " +
        "du test NVT, port et protocole — ce qui permet de reconnaître un même " +
        "constat malgré un changement de libellé, de description ou de " +
        "sévérité entre deux versions du flux OpenVAS. Un même test observé " +
        "sur un autre port est en revanche traité comme un constat distinct : " +
        "l’exposition y est réellement différente.",
    },

    { kind: "pageBreak" },
    { kind: "heading", level: 1, text: "Constats corrigés" },
    sectionForOutcome(
      "Présents dans le scan initial, absents du scan de validation",
      "Aucun constat n’a été corrigé entre les deux scans.",
      fixed,
    ),

    { kind: "heading", level: 1, text: "Constats persistants" },
    sectionForOutcome(
      "Présents dans les deux scans",
      "Aucun constat ne persiste entre les deux scans.",
      persistent,
    ),

    { kind: "heading", level: 1, text: "Constats nouveaux" },
    sectionForOutcome(
      "Absents du scan initial, présents dans le scan de validation",
      "Aucun constat n’est apparu entre les deux scans.",
      added,
    ),

    { kind: "heading", level: 1, text: "Évolutions de sévérité" },
    {
      kind: "table",
      emptyLabel: "Aucun constat n’a changé de sévérité entre les deux scans.",
      columns: [
        { label: "Constat", width: 44 },
        { label: "Actif", width: 20 },
        { label: "Évolution", width: 16 },
        { label: "CVSS avant", width: 10, align: "right" },
        { label: "CVSS après", width: 10, align: "right" },
      ],
      rows: shifted.map((item) => ({
        severity: item.severity,
        cells: [
          item.title,
          item.assetLabel,
          item.shiftLabel,
          optionalScore(item.cvssBefore),
          optionalScore(item.cvssAfter),
        ],
      })),
    },

    { kind: "heading", level: 1, text: "Conclusion" },
    {
      kind: "paragraph",
      text:
        comparison.persistentCount === 0 && comparison.newCount === 0
          ? "Toutes les faiblesses observées lors du scan initial ont disparu " +
            "et aucune n’est apparue depuis. La campagne de correction est " +
            "validée sur ce périmètre."
          : riskDelta < 0
            ? `Le niveau d’exposition a reculé de ${Math.abs(riskDelta)} point(s). ` +
              `Les ${comparison.persistentCount} constat(s) persistant(s) doivent ` +
              "faire l’objet d’une reprise : une correction appliquée sans effet " +
              "mesurable est une correction à revoir, non une correction acquise."
            : riskDelta > 0
              ? `Le niveau d’exposition a progressé de ${riskDelta} point(s) malgré ` +
                "les corrections appliquées. L’apparition de nouveaux constats " +
                "domine l’effet des corrections : le périmètre doit être examiné " +
                "avant la poursuite du plan de remédiation."
              : "Le niveau d’exposition est stable entre les deux scans. Les " +
                "corrections appliquées n’ont pas encore produit d’effet " +
                "mesurable sur le score de risque.",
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
      kind: "COMPARISON",
      organizationName: context.organizationName,
      scopeLabel: context.scopeLabel,
      subtitle: kindSubtitles.COMPARISON,
      title: reportKindLabels.COMPARISON,
    },
    sections,
  };
}
