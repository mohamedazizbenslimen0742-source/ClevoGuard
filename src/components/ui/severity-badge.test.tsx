import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SeverityBadge } from "./severity-badge";

describe("SeverityBadge", () => {
  it.each([
    ["critical", "Critique"],
    ["high", "Élevée"],
    ["medium", "Moyenne"],
    ["low", "Faible"],
    ["info", "Information"],
  ] as const)("renders the %s severity in French", (severity, label) => {
    render(<SeverityBadge severity={severity} />);

    expect(screen.getByText(label)).toBeVisible();
  });
});
