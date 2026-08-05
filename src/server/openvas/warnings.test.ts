import { describe, expect, it } from "vitest";

import { WarningCollector } from "@/server/openvas/warnings";

describe("collecte des avertissements", () => {
  it("ne produit aucun message lorsqu’aucun incident n’est relevé", () => {
    expect(new WarningCollector().toMessages()).toEqual([]);
  });

  it("agrège les occurrences d’un même code", () => {
    const collector = new WarningCollector();

    collector.add("MISSING_CVE");
    collector.add("MISSING_CVE");
    collector.add("MISSING_CVE");

    expect(collector.count("MISSING_CVE")).toBe(3);
    expect(collector.toMessages()).toEqual(["3 résultat(s) sans CVE associé."]);
  });

  it("accepte un incrément explicite", () => {
    const collector = new WarningCollector();

    collector.add("MULTIPLE_HOSTS", 4);

    expect(collector.count("MULTIPLE_HOSTS")).toBe(4);
  });

  it("produit un message par code relevé", () => {
    const collector = new WarningCollector();

    collector.add("MISSING_PORT");
    collector.add("DUPLICATE_IN_REPORT", 2);

    expect(collector.toMessages()).toHaveLength(2);
  });

  it("n’interpole que des compteurs, jamais de contenu de rapport", () => {
    const collector = new WarningCollector();

    collector.add("MISSING_HOST", 7);

    const [message] = collector.toMessages();

    // Le message décrit un volume, sans citer la moindre valeur analysée.
    expect(message).toContain("7");
    expect(message).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
  });

  it("renvoie zéro pour un code jamais signalé", () => {
    expect(new WarningCollector().count("INVALID_DATE")).toBe(0);
  });
});
