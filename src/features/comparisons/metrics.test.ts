import { describe, expect, it } from "vitest";

import { calculateComparisonMetrics } from "./metrics";

describe("calculateComparisonMetrics", () => {
  it("counts fixed, persistent, and new findings", () => {
    const result = calculateComparisonMetrics([
      { outcome: "fixed", severity: "critical" },
      { outcome: "fixed", severity: "high" },
      { outcome: "persistent", severity: "high" },
      { outcome: "new", severity: "medium" },
    ]);

    expect(result).toEqual({
      fixed: 2,
      persistent: 1,
      new: 1,
      remediationRate: 50,
    });
  });

  it("handles an empty comparison", () => {
    expect(calculateComparisonMetrics([])).toEqual({
      fixed: 0,
      persistent: 0,
      new: 0,
      remediationRate: 0,
    });
  });
});
