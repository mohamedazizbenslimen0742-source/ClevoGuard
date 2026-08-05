import { describe, expect, it } from "vitest";

import { isAppError } from "@/server/errors";
import {
  assertAliasesOnly,
  buildPayload,
  findRawIdentifiers,
  type PayloadSource,
} from "@/server/llm/redaction";

/** Constat anonymisé de référence, tel que produit par la Phase 4. */
function anonymizedSource(
  overrides: Partial<PayloadSource["finding"]> = {},
): PayloadSource {
  return {
    action: "SIMPLE_EXPLANATION",
    asset: {
      alias: "ASSET-001",
      criticality: "CRITICAL",
      environment: "Production",
      operatingSystem: "Ubuntu Server 22.04 LTS",
    },
    finding: {
      cves: ["CVE-2024-6387"],
      cvss: 9.8,
      description:
        "Le service SSH de HOST-001 expose une version vulnérable sur DOMAIN-001.",
      port: "22",
      protocol: "TCP",
      remediationStatus: "TO_FIX",
      service: "OpenSSH 8.9p1",
      severity: "CRITICAL",
      title: "RegreSSHion — OpenSSH",
      ...overrides,
    },
  };
}

describe("détection d’identifiants bruts", () => {
  it("repère une adresse IPv4", () => {
    expect(findRawIdentifiers("hôte 10.10.20.11 joignable")).toContain(
      "10.10.20.11",
    );
  });

  it("repère une adresse IPv6", () => {
    expect(
      findRawIdentifiers("adresse 2001:db8:85a3::8a2e:370:7334"),
    ).not.toEqual([]);
  });

  it("repère un nom pleinement qualifié", () => {
    expect(findRawIdentifiers("serveur web01.lab.invalid")).toContain(
      "web01.lab.invalid",
    );
  });

  it("repère une adresse e-mail", () => {
    expect(findRawIdentifiers("contact admin@lab.invalid")).toContain(
      "admin@lab.invalid",
    );
  });

  it("repère une adresse en fin de phrase, suivie d’un point", () => {
    // Un point de ponctuation ne doit pas masquer l'adresse : la manquer
    // constituerait un faux négatif, c'est-à-dire une fuite silencieuse.
    expect(findRawIdentifiers("Service joignable sur 10.10.20.11.")).toContain(
      "10.10.20.11",
    );
  });

  it("ne confond pas un OID NVT avec une adresse IP", () => {
    // Les quatre premiers segments de « 1.3.6.1.4.1.25623… » forment une
    // adresse syntaxiquement valide : elle ne doit pas être signalée.
    expect(findRawIdentifiers("OID 1.3.6.1.4.1.25623.1.0.151873")).toEqual([]);
  });

  it("ne confond pas une version logicielle avec un nom d’hôte", () => {
    expect(findRawIdentifiers("nginx 1.22.1 et OpenSSH 8.9p1")).toEqual([]);
  });

  it("laisse passer les alias et les identifiants CVE", () => {
    expect(
      findRawIdentifiers(
        "HOST-001 DOMAIN-001 ASSET-001 USER-001 CVE-2024-6387",
      ),
    ).toEqual([]);
  });
});

describe("charge utile destinée au modèle", () => {
  it("accepte un constat correctement anonymisé", () => {
    expect(() =>
      assertAliasesOnly(buildPayload(anonymizedSource())),
    ).not.toThrow();
  });

  it("refuse une adresse IP restée dans la description", () => {
    const payload = buildPayload(
      anonymizedSource({
        description: "Le service répond sur 10.10.20.11 depuis la sonde.",
      }),
    );

    expect(() => assertAliasesOnly(payload)).toThrow();
  });

  it("refuse un nom d’hôte resté dans le titre", () => {
    const payload = buildPayload(
      anonymizedSource({ title: "Faille sur web01.lab.invalid" }),
    );

    expect(() => assertAliasesOnly(payload)).toThrow();
  });

  it("refuse une adresse e-mail restée dans le service", () => {
    const payload = buildPayload(
      anonymizedSource({ service: "relais admin@lab.invalid" }),
    );

    expect(() => assertAliasesOnly(payload)).toThrow();
  });

  it("signale l’anomalie sans divulguer la valeur fuitée", () => {
    const payload = buildPayload(
      anonymizedSource({ description: "sonde 10.10.20.11" }),
    );

    try {
      assertAliasesOnly(payload);
      throw new Error("la vérification aurait dû interrompre l’envoi");
    } catch (error) {
      expect(isAppError(error)).toBe(true);
      // Le message compte les fuites mais ne les cite pas : le journal ne doit
      // pas devenir le véhicule de la fuite qu'il signale.
      expect((error as Error).message).not.toContain("10.10.20.11");
      expect((error as Error).message).toContain("1 identifiant");
    }
  });

  it("inspecte la charge sérialisée, pas une liste de champs connus", () => {
    // Un identifiant placé dans un champ auquel personne n'a pensé — ici le nom
    // du scan — doit être détecté au même titre qu'un champ structuré.
    const payload = buildPayload({
      ...anonymizedSource(),
      scan: {
        criticalCount: 3,
        findingCount: 12,
        highCount: 4,
        name: "Scan de 10.10.20.11",
      },
    });

    expect(() => assertAliasesOnly(payload)).toThrow();
  });
});

describe("minimisation de la charge", () => {
  it("ne transmet que les champs nécessaires au raisonnement", () => {
    const payload = buildPayload(anonymizedSource());

    expect(Object.keys(payload).sort()).toEqual(["action", "asset", "finding"]);
    expect(Object.keys(payload.finding).sort()).toEqual([
      "cves",
      "cvss",
      "description",
      "port",
      "protocol",
      "remediationStatus",
      "service",
      "severity",
      "title",
    ]);
  });

  it("tronque une description démesurée", () => {
    const payload = buildPayload(
      anonymizedSource({ description: "a".repeat(10_000) }),
    );

    expect(payload.finding.description.length).toBeLessThanOrEqual(4001);
  });

  it("borne le nombre de CVE transmis", () => {
    const payload = buildPayload(
      anonymizedSource({
        cves: Array.from(
          { length: 40 },
          (_, index) => `CVE-2024-${1000 + index}`,
        ),
      }),
    );

    expect(payload.finding.cves).toHaveLength(12);
  });
});
