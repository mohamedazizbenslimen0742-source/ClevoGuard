import type { Severity } from "@/generated/prisma/enums";

/**
 * Score de risque d'un scan, sur 100.
 *
 * Le score est la moyenne des poids de sévérité des constats observés. Cette
 * définition est délibérément simple et documentée : elle rend l'évolution
 * entre deux scans lisible sans prétendre modéliser le risque réel, qui
 * dépendrait d'un contexte métier que la plateforme ne connaît pas.
 *
 * Un scan sans constat vaut 0 : aucune exposition observée.
 */
const severityWeights: Record<Severity, number> = {
  CRITICAL: 100,
  HIGH: 75,
  MEDIUM: 50,
  LOW: 25,
  INFO: 5,
};

export function scanRiskScore(severities: readonly Severity[]): number {
  if (severities.length === 0) return 0;

  const total = severities.reduce(
    (sum, severity) => sum + severityWeights[severity],
    0,
  );

  return Math.round(total / severities.length);
}
