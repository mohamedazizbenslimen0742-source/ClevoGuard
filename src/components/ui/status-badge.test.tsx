import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusBadge } from "./status-badge";

describe("StatusBadge", () => {
  it("renders a known remediation status in French", () => {
    render(<StatusBadge status="in_progress" />);

    expect(screen.getByText("En cours")).toBeVisible();
  });

  it("allows a concise accessible label to be overridden", () => {
    render(<StatusBadge status="healthy" label="Opérationnel" />);

    expect(screen.getByText("Opérationnel")).toBeVisible();
  });
});
