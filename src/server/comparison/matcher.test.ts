import { describe, expect, it } from "vitest";

import {
  compareScans,
  type ComparableOccurrence,
} from "@/server/comparison/matcher";

function occurrence(
  findingId: string,
  overrides: Partial<ComparableOccurrence> = {},
): ComparableOccurrence {
  return {
    assetId: "asset-vps-173",
    cvss: 7.5,
    findingId,
    severity: "HIGH",
    title: `Constat ${findingId}`,
    ...overrides,
  };
}

describe("classification des constats", () => {
  it("distingue corrigé, persistant et nouveau", () => {
    const summary = compareScans(
      [occurrence("f-1"), occurrence("f-2")],
      [occurrence("f-2"), occurrence("f-3")],
    );

    expect(summary.fixedCount).toBe(1);
    expect(summary.persistentCount).toBe(1);
    expect(summary.newCount).toBe(1);

    const byId = new Map(summary.items.map((item) => [item.findingId, item]));

    expect(byId.get("f-1")?.outcome).toBe("FIXED");
    expect(byId.get("f-2")?.outcome).toBe("PERSISTENT");
    expect(byId.get("f-3")?.outcome).toBe("NEW");
  });

  it("ne classe rien lorsque les deux scans sont vides", () => {
    const summary = compareScans([], []);

    expect(summary.items).toEqual([]);
    expect(summary.remediationRate).toBe(0);
  });

  it("classe tout en corrigé lorsque le scan de validation est vide", () => {
    const summary = compareScans([occurrence("f-1"), occurrence("f-2")], []);

    expect(summary.fixedCount).toBe(2);
    expect(summary.remediationRate).toBe(100);
  });
});

describe("robustesse du rapprochement", () => {
  it("reste persistant malgré un titre modifié", () => {
    // Le rapprochement s'appuie sur l'identité du constat, jamais sur le titre.
    const summary = compareScans(
      [occurrence("f-1", { title: "RegreSSHion — OpenSSH" })],
      [occurrence("f-1", { title: "OpenSSH : exécution de code à distance" })],
    );

    expect(summary.persistentCount).toBe(1);
    expect(summary.fixedCount).toBe(0);
    expect(summary.newCount).toBe(0);
    // Le libellé le plus récent est retenu pour l'affichage.
    expect(summary.items[0]?.title).toBe(
      "OpenSSH : exécution de code à distance",
    );
  });

  it("reste persistant malgré une sévérité modifiée, et signale l’écart", () => {
    const summary = compareScans(
      [occurrence("f-1", { severity: "MEDIUM", cvss: 5 })],
      [occurrence("f-1", { severity: "CRITICAL", cvss: 9.8 })],
    );

    const item = summary.items[0];

    expect(item?.outcome).toBe("PERSISTENT");
    expect(item?.severityBefore).toBe("MEDIUM");
    expect(item?.severityAfter).toBe("CRITICAL");
    expect(item?.severityShift).toBe("AGGRAVATED");
    expect(summary.aggravatedCount).toBe(1);
  });

  it("signale une sévérité en amélioration", () => {
    const summary = compareScans(
      [occurrence("f-1", { severity: "CRITICAL" })],
      [occurrence("f-1", { severity: "LOW" })],
    );

    expect(summary.items[0]?.severityShift).toBe("IMPROVED");
    expect(summary.improvedCount).toBe(1);
    expect(summary.aggravatedCount).toBe(0);
  });

  it("ne signale aucun écart lorsque la sévérité est inchangée", () => {
    const summary = compareScans(
      [occurrence("f-1", { severity: "HIGH" })],
      [occurrence("f-1", { severity: "HIGH" })],
    );

    expect(summary.items[0]?.severityShift).toBe("UNCHANGED");
    expect(summary.aggravatedCount).toBe(0);
    expect(summary.improvedCount).toBe(0);
  });

  it("traite un même NVT sur un autre port comme un corrigé et un nouveau", () => {
    // Le port entre dans l'empreinte : deux ports distincts produisent deux
    // constats distincts. Ce n'est pas une limite, c'est le comportement voulu.
    const summary = compareScans(
      [occurrence("f-ssh-22")],
      [occurrence("f-ssh-2222")],
    );

    expect(summary.fixedCount).toBe(1);
    expect(summary.newCount).toBe(1);
    expect(summary.persistentCount).toBe(0);
  });

  it("ne compte qu’une fois une occurrence dupliquée", () => {
    const summary = compareScans(
      [occurrence("f-1"), occurrence("f-1"), occurrence("f-1")],
      [occurrence("f-1"), occurrence("f-1")],
    );

    expect(summary.items).toHaveLength(1);
    expect(summary.persistentCount).toBe(1);
  });
});

describe("indicateurs", () => {
  it("calcule le taux de remédiation sur les seuls constats déjà connus", () => {
    // 2 corrigés sur 4 constats connus au scan initial : les nouveaux constats
    // n'entrent pas au dénominateur, ils n'avaient pas encore été traités.
    const summary = compareScans(
      [
        occurrence("f-1"),
        occurrence("f-2"),
        occurrence("f-3"),
        occurrence("f-4"),
      ],
      [occurrence("f-3"), occurrence("f-4"), occurrence("f-5")],
    );

    expect(summary.fixedCount).toBe(2);
    expect(summary.persistentCount).toBe(2);
    expect(summary.newCount).toBe(1);
    expect(summary.remediationRate).toBe(50);
  });

  it("conserve les scores CVSS avant et après", () => {
    const summary = compareScans(
      [occurrence("f-1", { cvss: 4 })],
      [occurrence("f-1", { cvss: 9.1 })],
    );

    expect(summary.items[0]?.cvssBefore).toBe(4);
    expect(summary.items[0]?.cvssAfter).toBe(9.1);
  });

  it("laisse le score absent du côté où le constat n’existe pas", () => {
    const summary = compareScans([occurrence("f-1")], [occurrence("f-2")]);
    const byId = new Map(summary.items.map((item) => [item.findingId, item]));

    expect(byId.get("f-1")?.cvssAfter).toBeNull();
    expect(byId.get("f-2")?.cvssBefore).toBeNull();
  });
});
