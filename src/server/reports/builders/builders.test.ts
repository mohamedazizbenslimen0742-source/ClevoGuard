import { describe, expect, it } from "vitest";

import { buildComparisonReport } from "@/server/reports/builders/comparison";
import { buildExecutiveReport } from "@/server/reports/builders/executive";
import { buildRemediationReport } from "@/server/reports/builders/remediation";
import {
  type ReportContext,
  type ReportFinding,
  type ReportTask,
} from "@/server/reports/builders/shared";
import { buildTechnicalReport } from "@/server/reports/builders/technical";
import type { ReportSection, ReportSnapshot } from "@/server/reports/snapshot";

/**
 * Les constructeurs sont purs : ces cas se démontrent sans base de données et
 * sans produire un seul octet de PDF.
 */

function context(overrides: Partial<ReportContext> = {}): ReportContext {
  return {
    anonymised: true,
    assetLabel: "ASSET-001",
    authorLabel: "Nora Benali",
    generatedAt: new Date("2026-08-05T09:00:00Z"),
    organizationName: "ClevoGuard Démonstration",
    scanMetadata: null,
    scopeLabel: "Périmètre de démonstration",
    ...overrides,
  };
}

function finding(overrides: Partial<ReportFinding> = {}): ReportFinding {
  return {
    aiContent: null,
    assetLabel: "ASSET-001",
    businessImpact: null,
    cves: ["CVE-2026-10001"],
    cvss: 9.8,
    description: "Exécution de code à distance via un service exposé.",
    evidence: null,
    port: "22",
    protocol: "tcp",
    qod: 95,
    service: "ssh",
    severity: "CRITICAL",
    solution: "Appliquer le correctif éditeur.",
    statusLabel: "À corriger",
    title: "Élévation de privilèges sur OpenSSH",
    ...overrides,
  };
}

function task(overrides: Partial<ReportTask> = {}): ReportTask {
  return {
    assetLabel: "ASSET-001",
    commentCount: 2,
    dueDate: new Date("2026-08-20T00:00:00Z"),
    findingTitle: "Élévation de privilèges sur OpenSSH",
    lastChangeAt: new Date("2026-08-01T00:00:00Z"),
    ownerLabel: "Marc Dubois",
    priorityLabel: "Urgente",
    severity: "CRITICAL",
    statusLabel: "En cours",
    title: "Corriger OpenSSH",
    ...overrides,
  };
}

/** Concatène tout le texte d'un document, quel que soit le type de section. */
function textOf(snapshot: ReportSnapshot): string {
  const fromSection = (section: ReportSection): string[] => {
    switch (section.kind) {
      case "heading":
      case "paragraph":
      case "notice":
        return [section.text];
      case "metrics":
        return section.items.flatMap((item) => [
          item.label,
          item.value,
          item.hint ?? "",
        ]);
      case "definitions":
        return section.items.flatMap((item) => [item.term, item.value]);
      case "distribution":
        return [section.title];
      case "table":
        return [
          section.title ?? "",
          section.emptyLabel,
          ...section.columns.map(({ label }) => label),
          ...section.rows.flatMap(({ cells }) => cells),
        ];
      case "finding":
        return [
          section.title,
          ...section.details.flatMap((entry) => [entry.term, entry.value]),
          ...section.paragraphs.flatMap((entry) => [entry.term, entry.value]),
        ];
      case "ai":
        return [section.title, section.provider, ...section.paragraphs];
      case "pageBreak":
        return [];
    }
  };

  return [
    snapshot.header.title,
    snapshot.header.subtitle,
    snapshot.header.scopeLabel,
    snapshot.header.authorLabel,
    snapshot.header.assetLabel ?? "",
    ...snapshot.sections.flatMap(fromSection),
  ].join("\n");
}

function sectionKinds(snapshot: ReportSnapshot): string[] {
  return snapshot.sections.map(({ kind }) => kind);
}

describe("entêtes communs aux quatre rapports", () => {
  const snapshots: ReportSnapshot[] = [
    buildExecutiveReport({
      context: context(),
      findings: [finding()],
      fixedCount: 3,
      openCount: 1,
    }),
    buildTechnicalReport({ context: context(), findings: [finding()] }),
    buildRemediationReport({ context: context(), tasks: [task()] }),
    buildComparisonReport({
      context: context(),
      comparison: {
        baselineDate: "20 juillet 2026",
        baselineName: "Scan initial",
        fixedCount: 12,
        items: [],
        newCount: 3,
        persistentCount: 9,
        remediationRate: 57,
        riskScoreAfter: 62,
        riskScoreBefore: 78,
        validationDate: "2 août 2026",
        validationName: "Validation",
      },
    }),
  ];

  it("portent titre, auteur, périmètre et date de génération", () => {
    for (const snapshot of snapshots) {
      expect(snapshot.header.title.length).toBeGreaterThan(0);
      expect(snapshot.header.authorLabel).toBe("Nora Benali");
      expect(snapshot.header.scopeLabel).toBe("Périmètre de démonstration");
      expect(snapshot.header.generatedAtIso).toBe("2026-08-05T09:00:00.000Z");
      expect(snapshot.version).toBe(1);
    }
  });

  it("comportent méthodologie, conclusion et mentions obligatoires", () => {
    for (const snapshot of snapshots) {
      const text = textOf(snapshot);

      expect(text).toContain("Méthodologie");
      expect(text).toContain("Conclusion");
      expect(text).toContain("Validation humaine requise");
      expect(text).toContain("Diffusion restreinte");
    }
  });

  it("préservent les accents français", () => {
    for (const snapshot of snapshots) {
      const text = textOf(snapshot);

      expect(text).toContain("é");
      expect(text).toMatch(/Méthodologie|sévérité|périmètre/);
    }
  });

  it("ne divulguent aucun identifiant technique", () => {
    // Les constructeurs ne reçoivent jamais de `cuid` : la garantie est
    // structurelle, ce test la verrouille contre une régression.
    for (const snapshot of snapshots) {
      expect(JSON.stringify(snapshot)).not.toMatch(/\bc[a-z0-9]{24}\b/);
    }
  });
});

describe("rapport exécutif", () => {
  it("calcule score, répartition et taux de remédiation", () => {
    const snapshot = buildExecutiveReport({
      context: context(),
      findings: [
        finding(),
        finding({ severity: "LOW", cvss: 3.1, title: "Bannière exposée" }),
      ],
      fixedCount: 6,
      openCount: 2,
    });

    const text = textOf(snapshot);

    expect(text).toContain("63/100");
    expect(text).toContain("75 %");
    expect(text).toContain("Répartition par sévérité");
  });

  it("reste lisible lorsque le périmètre est sain", () => {
    // Section optionnelle vide : le tableau doit annoncer son vide plutôt que
    // de laisser un titre orphelin.
    const snapshot = buildExecutiveReport({
      context: context(),
      findings: [],
      fixedCount: 0,
      openCount: 0,
    });

    const text = textOf(snapshot);

    expect(text).toContain("Aucun constat");
    expect(text).toContain("Aucun constat ouvert sur le périmètre retenu.");
    expect(text).not.toContain("NaN");
    expect(text).not.toContain("undefined");
  });

  it("limite la liste des constats principaux", () => {
    const snapshot = buildExecutiveReport({
      context: context(),
      findings: Array.from({ length: 40 }, (_, index) =>
        finding({ cvss: index / 10, title: `Constat ${index}` }),
      ),
      fixedCount: 0,
      openCount: 40,
    });

    const table = snapshot.sections.find((section) => section.kind === "table");

    expect(table?.kind).toBe("table");
    expect(table?.kind === "table" && table.rows).toHaveLength(8);
  });
});

describe("rapport technique", () => {
  it("détaille chaque constat et classe par sévérité", () => {
    const snapshot = buildTechnicalReport({
      context: context(),
      findings: [
        finding({ severity: "LOW", cvss: 2, title: "Constat faible" }),
        finding({ severity: "CRITICAL", cvss: 9.9, title: "Constat critique" }),
      ],
    });

    const details = snapshot.sections.filter(
      (section) => section.kind === "finding",
    );

    expect(details).toHaveLength(2);
    expect(details[0]?.kind === "finding" && details[0].title).toBe(
      "Constat critique",
    );
  });

  it("marque le contenu produit par un modèle et adapte la mention", () => {
    const snapshot = buildTechnicalReport({
      context: context(),
      findings: [
        finding({
          aiContent: {
            humanValidated: false,
            paragraphs: ["Explication reformulée pour une audience métier."],
            provider: "ollama · qwen2.5:7b-instruct",
            title: "Explication simplifiée",
          },
        }),
      ],
    });

    expect(sectionKinds(snapshot)).toContain("ai");
    expect(textOf(snapshot)).toContain(
      "Contenu généré par intelligence artificielle",
    );
  });

  it("déclare l’absence de contenu généré lorsqu’il n’y en a pas", () => {
    const snapshot = buildTechnicalReport({
      context: context(),
      findings: [finding()],
    });

    expect(sectionKinds(snapshot)).not.toContain("ai");
    expect(textOf(snapshot)).toContain(
      "Aucun contenu généré par intelligence artificielle",
    );
  });

  it("supporte une description très longue sans la tronquer", () => {
    const description = "Détail circonstancié. ".repeat(400);
    const snapshot = buildTechnicalReport({
      context: context(),
      findings: [finding({ description })],
    });

    const detail = snapshot.sections.find(
      (section) => section.kind === "finding",
    );

    expect(
      detail?.kind === "finding" &&
        detail.paragraphs.find(({ term }) => term === "Description")?.value,
    ).toHaveLength(description.length);
  });

  it("signale explicitement la troncature sur un très grand volume", () => {
    const snapshot = buildTechnicalReport({
      context: context(),
      findings: Array.from({ length: 250 }, (_, index) =>
        finding({ title: `Constat ${index}` }),
      ),
    });

    const summary = snapshot.sections.find(
      (section) => section.kind === "table",
    );

    // Le sommaire reste exhaustif, seul le détail est borné.
    expect(summary?.kind === "table" && summary.rows).toHaveLength(250);
    expect(
      snapshot.sections.filter((section) => section.kind === "finding"),
    ).toHaveLength(75);
    expect(textOf(snapshot)).toContain("Rapport tronqué");
  });

  it("remplace les champs optionnels absents par un tiret", () => {
    const snapshot = buildTechnicalReport({
      context: context(),
      findings: [
        finding({
          businessImpact: null,
          cves: [],
          cvss: null,
          evidence: null,
          qod: null,
          service: null,
          solution: null,
        }),
      ],
    });

    const text = textOf(snapshot);

    expect(text).toContain("—");
    expect(text).not.toContain("null");
    expect(text).not.toContain("undefined");
  });
});

describe("rapport de remédiation", () => {
  it("isole les actions dépassant leur échéance", () => {
    const snapshot = buildRemediationReport({
      context: context(),
      tasks: [
        task({ dueDate: new Date("2026-07-01T00:00:00Z") }),
        task({ title: "Action à venir", dueDate: new Date("2026-09-01") }),
      ],
    });

    const text = textOf(snapshot);

    expect(text).toContain("Actions en retard");
    expect(text).toContain("1 action(s) ont dépassé leur échéance");
  });

  it("ne considère pas comme en retard une action close", () => {
    const snapshot = buildRemediationReport({
      context: context(),
      tasks: [
        task({
          dueDate: new Date("2026-01-01T00:00:00Z"),
          statusLabel: "Corrigé",
        }),
      ],
    });

    expect(textOf(snapshot)).not.toContain("Actions en retard");
  });

  it("annonce l’absence de toute tâche plutôt que d’afficher un vide", () => {
    const snapshot = buildRemediationReport({ context: context(), tasks: [] });
    const text = textOf(snapshot);

    expect(text).toContain("Aucune tâche de remédiation n’a été ouverte");
    expect(text).toContain("Aucune tâche de remédiation à présenter.");
  });

  it("nomme explicitement une action sans responsable", () => {
    const snapshot = buildRemediationReport({
      context: context(),
      tasks: [task({ ownerLabel: null })],
    });

    expect(textOf(snapshot)).toContain("Non assignée");
  });
});

describe("rapport initial contre validation", () => {
  const comparison = {
    baselineDate: "20 juillet 2026",
    baselineName: "Scan initial VPS-173",
    fixedCount: 12,
    newCount: 3,
    persistentCount: 9,
    remediationRate: 57,
    riskScoreAfter: 62,
    riskScoreBefore: 78,
    validationDate: "2 août 2026",
    validationName: "Validation VPS-173",
  };

  it("reprend les chiffres persistés sans les recalculer", () => {
    const snapshot = buildComparisonReport({
      context: context(),
      comparison: { ...comparison, items: [] },
    });

    const text = textOf(snapshot);

    expect(text).toContain("57 %");
    expect(text).toContain("78 → 62");
    expect(text).toContain("En baisse de 16 point(s)");
  });

  it("sépare corrigés, persistants et nouveaux", () => {
    const snapshot = buildComparisonReport({
      context: context(),
      comparison: {
        ...comparison,
        items: [
          {
            assetLabel: "ASSET-001",
            cvssAfter: null,
            cvssBefore: 9.8,
            outcomeLabel: "Corrigée",
            severity: "CRITICAL",
            shiftLabel: "Inchangée",
            title: "Constat corrigé",
          },
          {
            assetLabel: "ASSET-001",
            cvssAfter: 7.5,
            cvssBefore: 5.0,
            outcomeLabel: "Persistante",
            severity: "HIGH",
            shiftLabel: "Aggravée",
            title: "Constat aggravé",
          },
        ],
      },
    });

    const text = textOf(snapshot);

    expect(text).toContain("Constats corrigés");
    expect(text).toContain("Constats persistants");
    expect(text).toContain("Aucun constat n’est apparu entre les deux scans.");
    expect(text).toContain("Aggravée");
  });

  it("documente la méthode de rapprochement dans le document lui-même", () => {
    const snapshot = buildComparisonReport({
      context: context(),
      comparison: { ...comparison, items: [] },
    });

    const text = textOf(snapshot);

    expect(text).toContain("Méthode de rapprochement");
    expect(text).toContain("n’utilise jamais le titre");
    expect(text).toContain("empreinte stable");
  });
});
