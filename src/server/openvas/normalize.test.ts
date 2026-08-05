import { describe, expect, it } from "vitest";

import {
  normalizeCves,
  normalizeDate,
  normalizePort,
  normalizeQod,
  normalizeSeverityScore,
  normalizeText,
  parseNvtTags,
  priorityFromSeverity,
  severityFromScore,
  severityFromThreat,
} from "@/server/openvas/normalize";

describe("score de sévérité", () => {
  it("accepte un score valide et l’arrondit au dixième", () => {
    expect(normalizeSeverityScore("9.84")).toBe(9.8);
    expect(normalizeSeverityScore(" 7.5 ")).toBe(7.5);
    expect(normalizeSeverityScore("0")).toBe(0);
  });

  it("rejette les scores hors plage", () => {
    // OpenVAS emploie -1 et -99 pour les entrées de journal et faux positifs.
    expect(normalizeSeverityScore("-1")).toBeNull();
    expect(normalizeSeverityScore("-99")).toBeNull();
    expect(normalizeSeverityScore("42")).toBeNull();
  });

  it("rejette une valeur non numérique ou absente", () => {
    expect(normalizeSeverityScore("élevé")).toBeNull();
    expect(normalizeSeverityScore(undefined)).toBeNull();
  });
});

describe("classement par sévérité", () => {
  it("applique les seuils CVSS usuels", () => {
    expect(severityFromScore(9.8)).toBe("CRITICAL");
    expect(severityFromScore(9)).toBe("CRITICAL");
    expect(severityFromScore(8.9)).toBe("HIGH");
    expect(severityFromScore(7)).toBe("HIGH");
    expect(severityFromScore(6.9)).toBe("MEDIUM");
    expect(severityFromScore(4)).toBe("MEDIUM");
    expect(severityFromScore(3.9)).toBe("LOW");
    expect(severityFromScore(0.1)).toBe("LOW");
    expect(severityFromScore(0)).toBe("INFO");
  });

  it("déduit la sévérité du niveau de menace déclaré", () => {
    expect(severityFromThreat("Critical")).toBe("CRITICAL");
    expect(severityFromThreat("high")).toBe("HIGH");
    expect(severityFromThreat("Log")).toBe("INFO");
    expect(severityFromThreat("False Positive")).toBe("INFO");
    expect(severityFromThreat("inconnu")).toBeNull();
    expect(severityFromThreat(undefined)).toBeNull();
  });

  it("dérive une priorité de traitement", () => {
    expect(priorityFromSeverity("CRITICAL")).toBe("URGENT");
    expect(priorityFromSeverity("HIGH")).toBe("HIGH");
    expect(priorityFromSeverity("MEDIUM")).toBe("NORMAL");
    expect(priorityFromSeverity("INFO")).toBe("LOW");
  });
});

describe("port et protocole", () => {
  it("scinde la notation OpenVAS", () => {
    expect(normalizePort("443/tcp")).toEqual({ port: "443", protocol: "TCP" });
    expect(normalizePort("general/icmp")).toEqual({
      port: "general",
      protocol: "ICMP",
    });
  });

  it("ignore le libellé de service ajouté par certaines versions", () => {
    expect(normalizePort("443/tcp (IANA: https)")).toEqual({
      port: "443",
      protocol: "TCP",
    });
  });

  it("retombe sur « general » lorsque le port est absent", () => {
    expect(normalizePort(undefined)).toEqual({
      port: "general",
      protocol: "TCP",
    });
    expect(normalizePort("   ")).toEqual({ port: "general", protocol: "TCP" });
  });
});

describe("qualité de détection", () => {
  it("accepte un pourcentage entier", () => {
    expect(normalizeQod("80")).toBe(80);
    expect(normalizeQod("0")).toBe(0);
    expect(normalizeQod("100")).toBe(100);
  });

  it("rejette une valeur hors bornes ou illisible", () => {
    expect(normalizeQod("101")).toBeNull();
    expect(normalizeQod("-1")).toBeNull();
    expect(normalizeQod("beaucoup")).toBeNull();
    expect(normalizeQod(undefined)).toBeNull();
  });
});

describe("identifiants CVE", () => {
  it("ne conserve que les identifiants bien formés, en majuscules", () => {
    expect(
      normalizeCves(["cve-2024-6387", "CVE-2024-6387", "NON-CVE"]),
    ).toEqual(["CVE-2024-6387"]);
  });

  it("renvoie une liste vide en l’absence de CVE valide", () => {
    expect(normalizeCves([])).toEqual([]);
    expect(normalizeCves(["CVE-24-1"])).toEqual([]);
  });
});

describe("métadonnées NVT", () => {
  it("découpe les paires clé=valeur séparées par une barre verticale", () => {
    const tags = parseNvtTags("summary=Un résumé|solution_type=VendorFix");

    expect(tags["summary"]).toBe("Un résumé");
    expect(tags["solution_type"]).toBe("VendorFix");
  });

  it("préserve les signes égal présents dans la valeur", () => {
    const tags = parseNvtTags("cvss_base_vector=AV:N/AC:L|summary=a=b");

    expect(tags["cvss_base_vector"]).toBe("AV:N/AC:L");
    expect(tags["summary"]).toBe("a=b");
  });

  it("ignore les segments inexploitables", () => {
    expect(parseNvtTags("|=vide|sansegal|")).toEqual({});
    expect(parseNvtTags(undefined)).toEqual({});
  });
});

describe("dates", () => {
  it("accepte une date ISO-8601", () => {
    expect(normalizeDate("2026-08-02T22:14:00Z")?.toISOString()).toBe(
      "2026-08-02T22:14:00.000Z",
    );
  });

  it("rejette une date illisible", () => {
    expect(normalizeDate("hier")).toBeNull();
    expect(normalizeDate("   ")).toBeNull();
    expect(normalizeDate(undefined)).toBeNull();
  });
});

describe("texte libre", () => {
  it("réduit les espaces horizontaux consécutifs", () => {
    expect(normalizeText("un    texte\t\tespacé")).toBe("un texte espacé");
  });

  it("supprime les caractères de contrôle en conservant les sauts de ligne", () => {
    const withControls = `ligne un${String.fromCharCode(0)}${String.fromCharCode(7)}\nligne deux`;

    expect(normalizeText(withControls)).toBe("ligne un\nligne deux");
  });

  it("limite les ruptures de paragraphe successives", () => {
    expect(normalizeText("a\n\n\n\n\nb")).toBe("a\n\nb");
  });

  it("renvoie null pour un contenu vide", () => {
    expect(normalizeText("   ")).toBeNull();
    expect(normalizeText(undefined)).toBeNull();
  });
});
