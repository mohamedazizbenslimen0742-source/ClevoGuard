import { describe, expect, it } from "vitest";

import {
  assertComparable,
  type ComparableScan,
} from "@/server/comparison/compatibility";
import { scanRiskScore } from "@/server/comparison/risk";
import { isAppError } from "@/server/errors";

function scan(overrides: Partial<ComparableScan> = {}): ComparableScan {
  return {
    assetId: "asset-vps-173",
    id: "scan-initial",
    occurrenceCount: 12,
    scannedAt: new Date("2026-07-20T21:02:00Z"),
    status: "COMPLETED",
    ...overrides,
  };
}

const validation = scan({
  id: "scan-validation",
  scannedAt: new Date("2026-08-02T20:14:00Z"),
});

describe("compatibilité des scans", () => {
  it("accepte deux scans terminés du même actif, dans l’ordre", () => {
    expect(() => assertComparable(scan(), validation)).not.toThrow();
  });

  it("refuse de comparer un scan à lui-même", () => {
    expect(() => assertComparable(scan(), scan())).toThrow();
  });

  it("refuse deux actifs différents", () => {
    expect(() =>
      assertComparable(
        scan(),
        scan({ id: "scan-autre", assetId: "asset-vps-62" }),
      ),
    ).toThrow();
  });

  it("refuse un scan non terminé", () => {
    expect(() =>
      assertComparable(
        scan(),
        scan({ id: "scan-en-cours", status: "PROCESSING" }),
      ),
    ).toThrow();
  });

  it("refuse un scan sans constat", () => {
    expect(() =>
      assertComparable(scan(), scan({ id: "scan-vide", occurrenceCount: 0 })),
    ).toThrow();
  });

  it("refuse un scan initial postérieur au scan de validation", () => {
    // Inverser l'ordre ferait passer les corrections pour des nouveautés.
    expect(() =>
      assertComparable(
        scan({ scannedAt: new Date("2026-08-10T00:00:00Z") }),
        validation,
      ),
    ).toThrow();
  });

  it("signale l’incompatibilité par une erreur applicative explicite", () => {
    try {
      assertComparable(
        scan(),
        scan({ id: "scan-autre", assetId: "asset-vps-62" }),
      );
      throw new Error("la vérification aurait dû refuser la paire");
    } catch (error) {
      expect(isAppError(error)).toBe(true);
      expect((error as Error).message).toContain("actifs différents");
    }
  });
});

describe("score de risque d’un scan", () => {
  it("vaut 0 pour un scan sans constat", () => {
    expect(scanRiskScore([])).toBe(0);
  });

  it("reflète la moyenne des poids de sévérité", () => {
    expect(scanRiskScore(["CRITICAL"])).toBe(100);
    expect(scanRiskScore(["LOW"])).toBe(25);
    expect(scanRiskScore(["CRITICAL", "LOW"])).toBe(63);
  });

  it("diminue lorsque les constats les plus graves disparaissent", () => {
    const avant = scanRiskScore(["CRITICAL", "HIGH", "MEDIUM"]);
    const apres = scanRiskScore(["MEDIUM"]);

    expect(apres).toBeLessThan(avant);
  });
});
