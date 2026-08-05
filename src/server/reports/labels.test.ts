import { describe, expect, it } from "vitest";

import { buildRemediationReport } from "@/server/reports/builders/remediation";
import type { ReportTask } from "@/server/reports/builders/shared";
import {
  aiAnalysisTypeLabels,
  comparisonOutcomeLabels,
  priorityLabels,
  remediationStatusLabels,
  scanTypeLabels,
  severityShiftLabel,
} from "@/server/reports/labels";

describe("libellés des énumérations", () => {
  it("couvre les sept statuts de remédiation", () => {
    expect(Object.values(remediationStatusLabels)).toEqual([
      "Nouveau",
      "À analyser",
      "À corriger",
      "En cours",
      "Corrigé",
      "Risque accepté",
      "Faux positif",
    ]);
  });

  it("ne laisse fuir aucune valeur d’énumération brute", () => {
    // Un rapport ne doit jamais afficher `FALSE_POSITIVE` : un lecteur n'a pas
    // à décoder le schéma de la base.
    const everyLabel = [
      ...Object.values(remediationStatusLabels),
      ...Object.values(priorityLabels),
      ...Object.values(scanTypeLabels),
      ...Object.values(comparisonOutcomeLabels),
      ...Object.values(aiAnalysisTypeLabels),
    ];

    for (const label of everyLabel) {
      expect(label).not.toMatch(/^[A-Z_]+$/);
      expect(label).not.toContain("_");
    }
  });

  it("lit une absence d’évolution de sévérité comme « inchangée »", () => {
    // Un constat corrigé ou nouveau n'a pas de sévérité à comparer : la case
    // ne doit pas rester vide dans le tableau.
    expect(severityShiftLabel(null)).toBe("Inchangée");
    expect(severityShiftLabel("UNCHANGED")).toBe("Inchangée");
    expect(severityShiftLabel("AGGRAVATED")).toBe("Aggravée");
    expect(severityShiftLabel("IMPROVED")).toBe("Atténuée");
  });
});

describe("cohérence entre les libellés et le rapport de remédiation", () => {
  function task(statusLabel: string): ReportTask {
    return {
      assetLabel: "ASSET-001",
      commentCount: 0,
      // Échéance largement dépassée : seule la clôture peut éviter le retard.
      dueDate: new Date("2020-01-01T00:00:00Z"),
      findingTitle: "Constat",
      lastChangeAt: null,
      ownerLabel: "Marc Dubois",
      priorityLabel: "Normale",
      severity: "HIGH",
      statusLabel,
      title: "Action",
    };
  }

  const context = {
    anonymised: true,
    assetLabel: "ASSET-001",
    authorLabel: "Nora Benali",
    generatedAt: new Date("2026-08-05T09:00:00Z"),
    organizationName: "ClevoGuard",
    scanMetadata: null,
    scopeLabel: "Périmètre",
  };

  function headingsOf(statusLabel: string): string[] {
    return buildRemediationReport({ context, tasks: [task(statusLabel)] })
      .sections.filter((section) => section.kind === "heading")
      .map((section) => section.text);
  }

  /**
   * Le constructeur reconnaît les statuts clos par leur libellé. Renommer un
   * libellé sans mettre à jour le constructeur ferait apparaître des actions
   * closes comme étant en retard, sans qu'aucun type ne s'en aperçoive.
   */
  it.each([
    remediationStatusLabels.FIXED,
    remediationStatusLabels.ACCEPTED,
    remediationStatusLabels.FALSE_POSITIVE,
  ])("ne compte pas « %s » parmi les actions en retard", (statusLabel) => {
    expect(headingsOf(statusLabel)).not.toContain("Actions en retard");
  });

  it.each([
    remediationStatusLabels.NEW,
    remediationStatusLabels.ANALYSIS,
    remediationStatusLabels.TO_FIX,
    remediationStatusLabels.IN_PROGRESS,
  ])("compte « %s » parmi les actions en retard", (statusLabel) => {
    expect(headingsOf(statusLabel)).toContain("Actions en retard");
  });
});
