import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { isAppError } from "@/server/errors";
import { parseOpenVasReport } from "@/server/openvas/parser";

function fixture(name: string): string {
  return readFileSync(join(__dirname, "__fixtures__", name), "utf8");
}

describe("rapport valide", () => {
  it("extrait les métadonnées du rapport", async () => {
    const report = await parseOpenVasReport(fixture("valid-report.xml"));

    expect(report.recognized).toBe(true);
    expect(report.reportId).toBe("11111111-2222-3333-4444-555555555555");
    expect(report.scanStart).toBe("2026-08-02T21:32:00Z");
    expect(report.scanEnd).toBe("2026-08-02T22:14:00Z");
    expect(report.findings).toHaveLength(5);
  });

  it("extrait les champs d’un constat sans les confondre avec ceux du NVT", async () => {
    const report = await parseOpenVasReport(fixture("valid-report.xml"));
    const finding = report.findings[0];

    expect(finding?.nvtOid).toBe("1.3.6.1.4.1.25623.1.0.910001");
    expect(finding?.title).toBe("OpenSSH affecte par une execution de code");
    expect(finding?.host).toBe("10.10.20.11");
    expect(finding?.hostname).toBe("web01.lab.invalid");
    expect(finding?.port).toBe("22/tcp");
    expect(finding?.severityScore).toBe("9.8");
    expect(finding?.threat).toBe("Critical");
    expect(finding?.qod).toBe("95");
    expect(finding?.cves).toEqual(["CVE-2026-10001"]);
  });

  it("sépare les références CVE des autres références", async () => {
    const report = await parseOpenVasReport(fixture("valid-report.xml"));

    expect(report.findings[0]?.references).toEqual([
      "https://securite.lab.invalid/avis/r-0001",
    ]);
  });

  it("conserve le texte d’un parent malgré un enfant intercalé", async () => {
    // `<host>10.10.20.11<asset/><hostname>…</hostname></host>` : l'adresse est
    // le texte propre de `host`, elle ne doit pas être perdue.
    const report = await parseOpenVasReport(fixture("valid-report.xml"));

    for (const finding of report.findings) {
      expect(finding.host).toBe("10.10.20.11");
    }
  });
});

describe("champs facultatifs absents", () => {
  it("analyse le rapport sans lever d’exception", async () => {
    const report = await parseOpenVasReport(fixture("missing-fields.xml"));

    expect(report.recognized).toBe(true);
    expect(report.findings).toHaveLength(3);
  });

  it("laisse les champs absents à null plutôt que d’échouer", async () => {
    const report = await parseOpenVasReport(fixture("missing-fields.xml"));
    const first = report.findings[0];

    expect(first?.nvtOid).toBeNull();
    expect(first?.port).toBeNull();
    expect(first?.severityScore).toBeNull();
    expect(first?.threat).toBe("Medium");
  });

  it("retient le nom du NVT lorsque le résultat n’en porte pas", async () => {
    const report = await parseOpenVasReport(fixture("missing-fields.xml"));

    expect(report.findings[1]?.title).toBe("Constat sans intitule de resultat");
  });
});

describe("doublons", () => {
  it("restitue chaque occurrence : la déduplication a lieu en aval", async () => {
    const report = await parseOpenVasReport(fixture("duplicate-findings.xml"));

    expect(report.findings).toHaveLength(3);
    expect(report.findings[0]?.nvtOid).toBe(report.findings[1]?.nvtOid);
    expect(report.findings[0]?.port).toBe(report.findings[1]?.port);
    expect(report.findings[2]?.nvtOid).not.toBe(report.findings[0]?.nvtOid);
  });
});

describe("fichiers refusés", () => {
  it("rejette un document XML malformé", async () => {
    await expect(
      parseOpenVasReport(fixture("malformed.xml")),
    ).rejects.toSatisfy(
      (error: unknown) => isAppError(error) && error.code === "VALIDATION",
    );
  });

  it("rejette toute déclaration DOCTYPE, neutralisant XXE", async () => {
    // Le fichier déclare une entité vers file:///etc/passwd et une autre vers
    // une URL distante : aucune ne doit être résolue.
    await expect(
      parseOpenVasReport(fixture("xxe-external-entity.xml")),
    ).rejects.toSatisfy(
      (error: unknown) =>
        isAppError(error) && error.message.includes("DOCTYPE"),
    );
  });

  it("rejette l’expansion récursive d’entités", async () => {
    await expect(
      parseOpenVasReport(fixture("billion-laughs.xml")),
    ).rejects.toSatisfy(
      (error: unknown) =>
        isAppError(error) && error.message.includes("DOCTYPE"),
    );
  });

  it("rejette une imbrication excessive", async () => {
    await expect(
      parseOpenVasReport(fixture("deeply-nested.xml")),
    ).rejects.toSatisfy(
      (error: unknown) =>
        isAppError(error) && error.message.includes("imbriqu"),
    );
  });
});

describe("document XML valide mais étranger", () => {
  it("est analysé sans erreur mais n’est pas reconnu comme un rapport", async () => {
    const report = await parseOpenVasReport(fixture("unsupported.xml"));

    expect(report.recognized).toBe(false);
    expect(report.findings).toHaveLength(0);
  });
});

describe("lecture en flux", () => {
  it("produit le même résultat qu’une lecture en une seule fois", async () => {
    const content = fixture("valid-report.xml");
    const bytes = new TextEncoder().encode(content);

    async function* chunks(): AsyncGenerator<Uint8Array> {
      // Des tranches volontairement petites, susceptibles de couper un
      // caractère multi-octets en deux.
      for (let index = 0; index < bytes.length; index += 64) {
        yield bytes.slice(index, index + 64);
      }
    }

    const streamed = await parseOpenVasReport(chunks());
    const direct = await parseOpenVasReport(content);

    expect(streamed.findings).toHaveLength(direct.findings.length);
    expect(streamed.findings[0]?.title).toBe(direct.findings[0]?.title);
  });
});
