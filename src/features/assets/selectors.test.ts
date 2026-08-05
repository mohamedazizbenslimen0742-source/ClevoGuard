import { describe, expect, it } from "vitest";

import { filterAssets } from "./selectors";

const assets = [
  { id: "a1", name: "VPS-173", status: "monitored", criticality: "critical" },
  {
    id: "a2",
    name: "Windows-Lab-01",
    status: "attention",
    criticality: "high",
  },
  {
    id: "a3",
    name: "Linux-Lab-01",
    status: "monitored",
    criticality: "medium",
  },
] as const;

describe("filterAssets", () => {
  it("matches the asset name without case sensitivity", () => {
    expect(
      filterAssets(assets, {
        query: "WINDOWS",
        status: "all",
        criticality: "all",
      }),
    ).toHaveLength(1);
  });

  it("combines status and criticality filters", () => {
    const result = filterAssets(assets, {
      query: "",
      status: "monitored",
      criticality: "critical",
    });

    expect(result.map(({ id }) => id)).toEqual(["a1"]);
  });

  it("returns every asset when filters are neutral", () => {
    expect(
      filterAssets(assets, { query: "", status: "all", criticality: "all" }),
    ).toHaveLength(3);
  });
});
