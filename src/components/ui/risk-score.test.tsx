import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RiskScore } from "./risk-score";

describe("RiskScore", () => {
  it("announces the score and risk level", () => {
    render(<RiskScore score={82} />);

    expect(
      screen.getByLabelText("Score de risque : 82 sur 100, critique"),
    ).toBeVisible();
  });

  it.each([
    [68, "Score de risque : 68 sur 100, élevé"],
    [42, "Score de risque : 42 sur 100, modéré"],
    [18, "Score de risque : 18 sur 100, faible"],
  ] as const)("announces the appropriate risk band for %i", (score, label) => {
    render(<RiskScore score={score} />);

    expect(screen.getByLabelText(label)).toBeVisible();
  });

  it("clamps values outside the supported range", () => {
    render(<RiskScore score={126} />);

    expect(screen.getByText("100")).toBeVisible();
  });

  it("clamps negative values to zero", () => {
    render(<RiskScore score={-8} size="sm" />);

    expect(screen.getByText("0")).toBeVisible();
  });

  it("supports the empty state before a scan is available", () => {
    render(<RiskScore score={null} />);

    expect(screen.getByLabelText("Score de risque indisponible")).toBeVisible();
  });
});
