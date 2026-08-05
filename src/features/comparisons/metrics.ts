interface ComparisonFinding {
  outcome: "fixed" | "persistent" | "new";
  severity: string;
}

export interface ComparisonMetrics {
  fixed: number;
  new: number;
  persistent: number;
  remediationRate: number;
}

export function calculateComparisonMetrics(
  findings: readonly ComparisonFinding[],
): ComparisonMetrics {
  const fixed = findings.filter(({ outcome }) => outcome === "fixed").length;
  const persistent = findings.filter(
    ({ outcome }) => outcome === "persistent",
  ).length;
  const newFindings = findings.filter(
    ({ outcome }) => outcome === "new",
  ).length;
  const remediationRate =
    findings.length === 0 ? 0 : Math.round((fixed / findings.length) * 100);

  return { fixed, persistent, new: newFindings, remediationRate };
}
