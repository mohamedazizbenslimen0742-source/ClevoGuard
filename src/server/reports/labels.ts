import type {
  AiAnalysisType,
  ComparisonOutcome,
  Priority,
  RemediationStatus,
  ScanType,
  SeverityShift,
} from "@/generated/prisma/enums";

/**
 * Libellés français des énumérations, tels qu'ils apparaissent dans un rapport.
 *
 * Les rapports ne transportent jamais une valeur d'énumération brute : un
 * lecteur n'a pas à décoder `FALSE_POSITIVE`. La traduction a lieu ici, entre la
 * base et le constructeur de document, ce qui laisse ce dernier entièrement
 * indépendant du schéma.
 */

export const remediationStatusLabels: Record<RemediationStatus, string> = {
  NEW: "Nouveau",
  ANALYSIS: "À analyser",
  TO_FIX: "À corriger",
  IN_PROGRESS: "En cours",
  FIXED: "Corrigé",
  ACCEPTED: "Risque accepté",
  FALSE_POSITIVE: "Faux positif",
};

export const priorityLabels: Record<Priority, string> = {
  URGENT: "Urgente",
  HIGH: "Haute",
  NORMAL: "Normale",
  LOW: "Basse",
};

export const scanTypeLabels: Record<ScanType, string> = {
  INITIAL: "Scan initial",
  VALIDATION: "Scan de validation",
};

export const comparisonOutcomeLabels: Record<ComparisonOutcome, string> = {
  FIXED: "Corrigée",
  PERSISTENT: "Persistante",
  NEW: "Nouvelle",
};

/**
 * Un constat corrigé ou nouveau n'a pas de sévérité à comparer : l'absence de
 * valeur se lit « inchangée » plutôt que de laisser une case vide.
 */
export function severityShiftLabel(shift: SeverityShift | null): string {
  if (shift === "AGGRAVATED") return "Aggravée";
  if (shift === "IMPROVED") return "Atténuée";

  return "Inchangée";
}

export const aiAnalysisTypeLabels: Record<AiAnalysisType, string> = {
  SIMPLE_EXPLANATION: "Explication simplifiée",
  TECHNICAL_EXPLANATION: "Analyse technique",
  BUSINESS_IMPACT: "Impact métier estimé",
  REMEDIATION_STEPS: "Étapes de remédiation proposées",
  PRIORITY_ESTIMATE: "Priorité estimée",
  EXECUTIVE_SUMMARY: "Résumé exécutif",
  REMEDIATION_PLAN: "Plan de remédiation",
};
