import { describe, expect, it } from "vitest";

import { primaryNavigation } from "./config";

describe("primaryNavigation", () => {
  it("contains every Phase 1 application destination in the requested order", () => {
    expect(primaryNavigation.map(({ label }) => label)).toEqual([
      "Vue d’ensemble",
      "Actifs",
      "Scans",
      "Vulnérabilités",
      "Remédiation",
      "Comparaisons",
      "Rapports",
      "Assistant IA",
      "Administration",
    ]);
  });

  it("uses unique application routes", () => {
    const hrefs = primaryNavigation.map(({ href }) => href);

    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});
