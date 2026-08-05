import type { ComparisonOutcome, Severity } from "@/generated/prisma/enums";

/**
 * Rapprochement entre un scan initial et un scan de validation.
 *
 * Le rapprochement ne s'appuie jamais sur le titre. Il repose sur l'identité du
 * constat (`findingId`), qui découle elle-même de l'empreinte stable calculée à
 * l'import : `alias d'actif | OID NVT | port | protocole`. Deux scans observant
 * la même faiblesse pointent donc vers le même constat, quelles que soient les
 * variations de libellé ou de description entre deux versions du flux OpenVAS.
 *
 * Module volontairement pur : il ne connaît ni Prisma, ni requête, ni session,
 * ce qui permet de démontrer son comportement sans base de données.
 */

export interface ComparableOccurrence {
  assetId: string;
  cvss: number | null;
  findingId: string;
  severity: Severity;
  title: string;
}

export type SeverityShift = "AGGRAVATED" | "IMPROVED" | "UNCHANGED";

export interface ComparisonItem {
  assetId: string;
  cvssAfter: number | null;
  cvssBefore: number | null;
  findingId: string;
  outcome: ComparisonOutcome;
  severity: Severity;
  severityAfter: Severity | null;
  severityBefore: Severity | null;
  /** Renseigné uniquement pour les constats persistants. */
  severityShift: SeverityShift | null;
  title: string;
}

export interface ComparisonSummary {
  aggravatedCount: number;
  fixedCount: number;
  improvedCount: number;
  items: ComparisonItem[];
  newCount: number;
  persistentCount: number;
  /**
   * Part des constats connus au scan initial qui ont été corrigés. Les constats
   * apparus depuis n'entrent pas au dénominateur : ils n'avaient pas encore été
   * soumis à l'effort de remédiation mesuré.
   */
  remediationRate: number;
}

const severityRank: Record<Severity, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
  INFO: 0,
};

/**
 * Déduplique par constat. Une même faiblesse ne doit peser qu'une fois, même si
 * le rapport la mentionne plusieurs fois.
 */
function indexByFinding(
  occurrences: readonly ComparableOccurrence[],
): Map<string, ComparableOccurrence> {
  const index = new Map<string, ComparableOccurrence>();

  for (const occurrence of occurrences) {
    if (!index.has(occurrence.findingId)) {
      index.set(occurrence.findingId, occurrence);
    }
  }

  return index;
}

function shiftBetween(before: Severity, after: Severity): SeverityShift {
  if (severityRank[after] > severityRank[before]) return "AGGRAVATED";
  if (severityRank[after] < severityRank[before]) return "IMPROVED";

  return "UNCHANGED";
}

export function compareScans(
  baseline: readonly ComparableOccurrence[],
  validation: readonly ComparableOccurrence[],
): ComparisonSummary {
  const before = indexByFinding(baseline);
  const after = indexByFinding(validation);

  const items: ComparisonItem[] = [];
  let aggravatedCount = 0;
  let improvedCount = 0;

  for (const [findingId, source] of before) {
    const target = after.get(findingId);

    if (!target) {
      // Présent avant, absent après : le constat a été corrigé.
      items.push({
        assetId: source.assetId,
        cvssAfter: null,
        cvssBefore: source.cvss,
        findingId,
        outcome: "FIXED",
        severity: source.severity,
        severityAfter: null,
        severityBefore: source.severity,
        severityShift: null,
        title: source.title,
      });
      continue;
    }

    const severityShift = shiftBetween(source.severity, target.severity);

    if (severityShift === "AGGRAVATED") aggravatedCount += 1;
    if (severityShift === "IMPROVED") improvedCount += 1;

    items.push({
      assetId: target.assetId,
      cvssAfter: target.cvss,
      cvssBefore: source.cvss,
      findingId,
      outcome: "PERSISTENT",
      // La sévérité affichée est celle observée le plus récemment.
      severity: target.severity,
      severityAfter: target.severity,
      severityBefore: source.severity,
      severityShift,
      // Le titre le plus récent est retenu : un intitulé peut évoluer sans que
      // le constat change d'identité.
      title: target.title,
    });
  }

  for (const [findingId, target] of after) {
    if (before.has(findingId)) continue;

    items.push({
      assetId: target.assetId,
      cvssAfter: target.cvss,
      cvssBefore: null,
      findingId,
      outcome: "NEW",
      severity: target.severity,
      severityAfter: target.severity,
      severityBefore: null,
      severityShift: null,
      title: target.title,
    });
  }

  const fixedCount = items.filter(({ outcome }) => outcome === "FIXED").length;
  const persistentCount = items.filter(
    ({ outcome }) => outcome === "PERSISTENT",
  ).length;
  const newCount = items.filter(({ outcome }) => outcome === "NEW").length;
  const known = fixedCount + persistentCount;

  return {
    aggravatedCount,
    fixedCount,
    improvedCount,
    items,
    newCount,
    persistentCount,
    remediationRate: known === 0 ? 0 : Math.round((fixedCount / known) * 100),
  };
}
