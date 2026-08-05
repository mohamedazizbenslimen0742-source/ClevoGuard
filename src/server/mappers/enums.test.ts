import { describe, expect, it } from "vitest";

import {
  OPEN_REMEDIATION_STATUSES,
  toDbRemediationStatus,
  toUiAssetStatus,
  toUiCriticality,
  toUiOutcome,
  toUiPriority,
  toUiRemediationStatus,
  toUiScanStatus,
  toUiScanType,
  toUiSeverity,
} from "@/server/mappers/enums";

describe("passerelle d’énumérations", () => {
  it("convertit les sévérités vers le vocabulaire de l’interface", () => {
    expect(toUiSeverity("CRITICAL")).toBe("critical");
    expect(toUiSeverity("INFO")).toBe("info");
  });

  it("présente un scan en attente comme un scan en cours", () => {
    expect(toUiScanStatus("PENDING")).toBe("processing");
    expect(toUiScanStatus("PROCESSING")).toBe("processing");
    expect(toUiScanStatus("COMPLETED")).toBe("completed");
    expect(toUiScanStatus("FAILED")).toBe("failed");
  });

  it("effectue un aller-retour fidèle sur les statuts de remédiation", () => {
    const statuses = [
      "NEW",
      "ANALYSIS",
      "TO_FIX",
      "IN_PROGRESS",
      "FIXED",
      "ACCEPTED",
      "FALSE_POSITIVE",
    ] as const;

    for (const status of statuses) {
      expect(toDbRemediationStatus(toUiRemediationStatus(status))).toBe(status);
    }
  });

  it("convertit la criticité et le statut d’un actif", () => {
    expect(toUiCriticality("CRITICAL")).toBe("critical");
    expect(toUiCriticality("LOW")).toBe("low");
    expect(toUiAssetStatus("MONITORED")).toBe("monitored");
    expect(toUiAssetStatus("ATTENTION")).toBe("attention");
    expect(toUiAssetStatus("OFFLINE")).toBe("offline");
  });

  it("convertit le type de scan et la priorité", () => {
    expect(toUiScanType("INITIAL")).toBe("initial");
    expect(toUiScanType("VALIDATION")).toBe("validation");
    expect(toUiPriority("URGENT")).toBe("urgent");
    expect(toUiPriority("NORMAL")).toBe("normal");
  });

  it("convertit les résultats de comparaison", () => {
    expect(toUiOutcome("FIXED")).toBe("fixed");
    expect(toUiOutcome("PERSISTENT")).toBe("persistent");
    expect(toUiOutcome("NEW")).toBe("new");
  });

  it("exclut les constats corrigés et les faux positifs du périmètre ouvert", () => {
    expect(OPEN_REMEDIATION_STATUSES).not.toContain("FIXED");
    expect(OPEN_REMEDIATION_STATUSES).not.toContain("FALSE_POSITIVE");
    // Un risque accepté reste une exposition réelle : il demeure comptabilisé.
    expect(OPEN_REMEDIATION_STATUSES).toContain("ACCEPTED");
  });
});
