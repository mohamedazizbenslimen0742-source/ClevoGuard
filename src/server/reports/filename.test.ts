import { describe, expect, it } from "vitest";

import {
  contentDisposition,
  reportFileName,
  slugify,
} from "@/server/reports/filename";

describe("assainissement d’un nom de fichier", () => {
  it("translittère les accents plutôt que de les supprimer", () => {
    // « Août » ne doit pas devenir « ao t » : le nom resterait lisible mais
    // amputé, et deux périmètres distincts pourraient se confondre.
    expect(slugify("Rapport de validation — Août")).toBe(
      "rapport-de-validation-aout",
    );
    expect(slugify("Réseau interne · Zone démilitarisée")).toBe(
      "reseau-interne-zone-demilitarisee",
    );
  });

  it("écarte toute tentative de traversée de chemin", () => {
    expect(slugify("../../etc/passwd")).toBe("etc-passwd");
    expect(slugify("C:\\Windows\\System32")).toBe("c-windows-system32");
  });

  it("écarte les caractères de contrôle et les retours à la ligne", () => {
    // Un retour chariot fermerait l'en-tête HTTP et laisserait écrire la suite.
    const injected = slugify("rapport\r\nSet-Cookie: session=vole");

    expect(injected).not.toContain("\r");
    expect(injected).not.toContain("\n");
    expect(injected).toBe("rapport-set-cookie-session-vole");
  });

  it("borne la longueur d’un segment", () => {
    expect(slugify("a".repeat(400))).toHaveLength(48);
  });

  it("ne produit jamais un segment vide non intentionnel", () => {
    expect(slugify("!!!")).toBe("");
    expect(slugify("")).toBe("");
  });
});

describe("nom de fichier d’un rapport", () => {
  const generatedAt = new Date("2026-08-05T09:30:00Z");

  it("compose un nom lisible et daté", () => {
    expect(
      reportFileName({
        discriminator: "a3f19c42",
        generatedAt,
        kind: "EXECUTIVE",
        scopeLabel: "VPS-173",
      }),
    ).toBe("clevoguard-rapport-executif-vps-173-2026-08-05-a3f19c42.pdf");
  });

  it("omet le périmètre lorsqu’il n’y en a pas", () => {
    expect(
      reportFileName({
        discriminator: "b17d",
        generatedAt,
        kind: "REMEDIATION",
        scopeLabel: null,
      }),
    ).toBe("clevoguard-rapport-remediation-2026-08-05-b17d.pdf");
  });

  it("ne laisse passer que des caractères sûrs, quelle que soit l’entrée", () => {
    const name = reportFileName({
      discriminator: "../../x",
      generatedAt,
      kind: "TECHNICAL",
      scopeLabel: "Actif « critique » /etc/shadow\r\n",
    });

    expect(name).toMatch(/^[a-z0-9-]+\.pdf$/);
    expect(name).not.toContain("..");
  });

  it("reste utilisable même si tout le contexte est illisible", () => {
    const name = reportFileName({
      discriminator: "!!!",
      generatedAt,
      kind: "COMPARISON",
      scopeLabel: "###",
    });

    expect(name).toBe("clevoguard-rapport-validation-2026-08-05-000000.pdf");
  });
});

describe("en-tête Content-Disposition", () => {
  it("émet les deux formes du nom", () => {
    const header = contentDisposition("clevoguard-rapport-executif.pdf");

    expect(header).toContain('filename="clevoguard-rapport-executif.pdf"');
    expect(header).toContain("filename*=UTF-8''");
  });

  it("revérifie son entrée au lieu de faire confiance à l’appelant", () => {
    // La fonction est la dernière barrière avant l'en-tête : elle ne suppose
    // pas que `reportFileName` a été appelé en amont.
    const header = contentDisposition("rapport\r\nX-Injecte: 1.pdf");

    expect(header).not.toContain("\r");
    expect(header).not.toContain("\n");
  });
});
