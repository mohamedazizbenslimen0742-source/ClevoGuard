import { describe, expect, it } from "vitest";

import { filterScans } from "./selectors";

const scans = [
  {
    id: "s1",
    name: "Scan initial VPS-173",
    status: "completed",
    type: "initial",
  },
  {
    id: "s2",
    name: "Validation VPS-173",
    status: "completed",
    type: "validation",
  },
  { id: "s3", name: "Scan Windows Lab", status: "failed", type: "initial" },
] as const;

describe("filterScans", () => {
  it("filters by status", () => {
    expect(
      filterScans(scans, { query: "", status: "failed", type: "all" }),
    ).toHaveLength(1);
  });

  it("filters by scan type and query", () => {
    const result = filterScans(scans, {
      query: "vps",
      status: "all",
      type: "validation",
    });

    expect(result.map(({ id }) => id)).toEqual(["s2"]);
  });
});
