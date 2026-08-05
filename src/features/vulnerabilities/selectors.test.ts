import { describe, expect, it } from "vitest";

import { filterAndSortVulnerabilities, paginate } from "./selectors";

const vulnerabilities = [
  {
    id: "v1",
    title: "Exécution de code à distance",
    assetId: "a1",
    severity: "critical",
    status: "new",
    cvss: 9.8,
    cves: ["CVE-2025-1111"],
  },
  {
    id: "v2",
    title: "Version TLS obsolète",
    assetId: "a2",
    severity: "medium",
    status: "in_progress",
    cvss: 5.9,
    cves: [],
  },
  {
    id: "v3",
    title: "Service exposé",
    assetId: "a1",
    severity: "high",
    status: "to_fix",
    cvss: 8.1,
    cves: ["CVE-2025-2222"],
  },
] as const;

describe("filterAndSortVulnerabilities", () => {
  it("searches titles and CVE identifiers", () => {
    const result = filterAndSortVulnerabilities(vulnerabilities, {
      query: "2025-1111",
      assetId: "all",
      severity: "all",
      status: "all",
      sort: "cvss-desc",
    });

    expect(result.map(({ id }) => id)).toEqual(["v1"]);
  });

  it("combines filters and sorts by CVSS ascending", () => {
    const result = filterAndSortVulnerabilities(vulnerabilities, {
      query: "",
      assetId: "a1",
      severity: "all",
      status: "all",
      sort: "cvss-asc",
    });

    expect(result.map(({ id }) => id)).toEqual(["v3", "v1"]);
  });
});

describe("paginate", () => {
  it("returns the requested page without mutating the collection", () => {
    const source = [1, 2, 3, 4, 5];

    expect(paginate(source, 2, 2)).toEqual([3, 4]);
    expect(source).toEqual([1, 2, 3, 4, 5]);
  });
});
