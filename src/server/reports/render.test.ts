// @vitest-environment node
import { describe, expect, it } from "vitest";

import { buildExecutiveReport } from "@/server/reports/builders/executive";
import type {
  ReportContext,
  ReportFinding,
} from "@/server/reports/builders/shared";
import { buildTechnicalReport } from "@/server/reports/builders/technical";
import {
  extractPdfText,
  pdfPageCount,
  renderReportPdf,
} from "@/server/reports/render";

/**
 * Ces cas ne se démontrent que sur un fichier réellement produit : la
 * pagination, l'encodage des accents et la tenue des tableaux dépendent du
 * moteur de rendu, pas du modèle de document.
 *
 * L'environnement Node est imposé : `renderToBuffer` s'appuie sur des API que
 * l'environnement jsdom par défaut du projet ne fournit pas.
 */

function context(overrides: Partial<ReportContext> = {}): ReportContext {
  return {
    anonymised: true,
    assetLabel: "ASSET-001",
    authorLabel: "Nora Benali",
    generatedAt: new Date("2026-08-05T09:00:00Z"),
    organizationName: "ClevoGuard Démonstration",
    scanMetadata: {
      endedAt: new Date("2026-08-02T20:14:00Z"),
      importedBy: "Marc Dubois",
      name: "Validation VPS-173",
      startedAt: new Date("2026-08-02T19:02:00Z"),
      type: "Authentifié",
    },
    scopeLabel: "Périmètre de démonstration",
    ...overrides,
  };
}

function finding(overrides: Partial<ReportFinding> = {}): ReportFinding {
  return {
    aiContent: null,
    assetLabel: "ASSET-001",
    businessImpact: "Interruption de service et exfiltration possible.",
    cves: ["CVE-2026-10001"],
    cvss: 9.8,
    description:
      "Une condition de concurrence dans le gestionnaire de signaux permet " +
      "l’exécution de code arbitraire avant authentification.",
    evidence: "Bannière : OpenSSH_9.2p1",
    port: "22",
    protocol: "tcp",
    qod: 95,
    service: "ssh",
    severity: "CRITICAL",
    solution: "Appliquer la mise à jour éditeur puis redémarrer le service.",
    statusLabel: "À corriger",
    title: "Élévation de privilèges sur OpenSSH",
    ...overrides,
  };
}

describe("production d’un fichier PDF", () => {
  it("produit un document valide et paginé", async () => {
    const pdf = await renderReportPdf(
      buildExecutiveReport({
        context: context(),
        findings: [finding()],
        fixedCount: 12,
        openCount: 1,
      }),
    );

    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(1_000);
    // Page de garde plus au moins une page de corps.
    expect(pdfPageCount(pdf)).toBeGreaterThanOrEqual(2);
  });

  it("numérote les pages", async () => {
    const pdf = await renderReportPdf(
      buildExecutiveReport({
        context: context(),
        findings: [finding()],
        fixedCount: 0,
        openCount: 1,
      }),
    );

    // La page de garde n'est pas numérotée, conformément à l'usage : la
    // numérotation commence donc au premier feuillet de corps.
    const text = extractPdfText(pdf);
    const numbers = [...text.matchAll(/Page (\d+) sur (\d+)/g)];

    expect(numbers.length).toBeGreaterThan(0);
    expect(numbers.map((match) => match[1])).toContain("2");

    const totals = new Set(numbers.map((match) => match[2]));

    // Un total qui varierait d'une page à l'autre trahirait une numérotation
    // calculée avant la pagination définitive.
    expect(totals.size).toBe(1);
  });

  it("restitue les caractères accentués français", async () => {
    const pdf = await renderReportPdf(
      buildTechnicalReport({
        context: context(),
        findings: [
          finding({
            title: "Vulnérabilité critique — accès non authentifié",
            description:
              "Élévation de privilèges via un canal déjà négocié ; " +
              "cœur du système exposé, où l’intégrité n’est plus garantie.",
          }),
        ],
      }),
    );

    const text = extractPdfText(pdf);

    expect(text).toContain("Vulnérabilité");
    expect(text).toContain("Élévation");
    expect(text).toContain("intégrité");
    expect(text).toContain("Méthodologie");
    // Un accent perdu se manifeste par un espace ou un point d'interrogation.
    expect(text).not.toContain("Vuln?rabilit");

    // La ponctuation typographique française sort de la plage Latin-1 : elle
    // est encodée dans la zone haute de WinAnsi, et se perdrait silencieusement
    // si la police n'était pas déclarée avec cet encodage.
    expect(text).toContain("cœur");
    expect(text).toContain("l’intégrité");
    expect(text).toContain("—");
  });

  it("porte les mentions obligatoires dans le fichier lui-même", async () => {
    const pdf = await renderReportPdf(
      buildTechnicalReport({ context: context(), findings: [finding()] }),
    );

    const text = extractPdfText(pdf);

    expect(text).toContain("Validation humaine requise");
    expect(text).toContain("Diffusion restreinte");
    expect(text).toContain("ClevoGuard");
  });

  it("signale visiblement le contenu produit par un modèle", async () => {
    const pdf = await renderReportPdf(
      buildTechnicalReport({
        context: context(),
        findings: [
          finding({
            aiContent: {
              humanValidated: false,
              paragraphs: ["Reformulation destinée à une audience métier."],
              provider: "ollama qwen2.5",
              title: "Explication simplifiée",
            },
          }),
        ],
      }),
    );

    const text = extractPdfText(pdf);

    expect(text.toUpperCase()).toContain("GÉNÉRÉ PAR IA");
    expect(text).toContain("non relu par un analyste");
  });

  it("pagine un très grand volume de constats", async () => {
    const findings = Array.from({ length: 250 }, (_, index) =>
      finding({
        cvss: 10 - (index % 100) / 10,
        title: `Constat numéro ${index} sur un service exposé`,
      }),
    );

    const started = Date.now();
    const pdf = await renderReportPdf(
      buildTechnicalReport({ context: context(), findings }),
    );
    const elapsed = Date.now() - started;

    expect(pdfPageCount(pdf)).toBeGreaterThan(10);
    expect(extractPdfText(pdf)).toContain("Rapport tronqué");
    // Une génération synchrone doit rester compatible avec une requête HTTP.
    expect(elapsed).toBeLessThan(30_000);
  }, 120_000);

  it("compose une description très longue sans la perdre", async () => {
    const description = `${"Analyse détaillée du comportement observé. ".repeat(150)}Fin du constat.`;

    const pdf = await renderReportPdf(
      buildTechnicalReport({
        context: context(),
        findings: [finding({ description })],
      }),
    );

    const text = extractPdfText(pdf);

    expect(text).toContain("Fin du constat.");
    expect(pdfPageCount(pdf)).toBeGreaterThan(2);
  }, 60_000);

  it("reste un document complet lorsque tout est vide", async () => {
    const pdf = await renderReportPdf(
      buildExecutiveReport({
        context: context({ assetLabel: null, scanMetadata: null }),
        findings: [],
        fixedCount: 0,
        openCount: 0,
      }),
    );

    const text = extractPdfText(pdf);

    expect(pdfPageCount(pdf)).toBeGreaterThanOrEqual(2);
    expect(text).toContain("Aucun constat ouvert sur le périmètre retenu.");
    expect(text).not.toContain("undefined");
    expect(text).not.toContain("NaN");
  });

  it("ne laisse fuir aucun identifiant interne ni adresse IP", async () => {
    // Même garantie que la frontière du fournisseur d'IA en Phase 5, appliquée
    // ici au fichier livré plutôt qu'à une charge utile réseau.
    const pdf = await renderReportPdf(
      buildTechnicalReport({ context: context(), findings: [finding()] }),
    );

    const text = extractPdfText(pdf);

    expect(text).not.toMatch(/\bc[a-z0-9]{24}\b/);
    expect(text).not.toMatch(/(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?!\.?\d)/);
  });
});
