import { describe, expect, it } from "vitest";

import {
  formatDateFr,
  formatDateTimeDotFr,
  formatDateTimeFr,
  parisSummerInstant,
} from "@/lib/format";

describe("formatage des dates", () => {
  it("rend une date au format long français", () => {
    expect(formatDateFr(parisSummerInstant(2026, 8, 2))).toBe("02 août 2026");
  });

  it("rend une date et une heure séparées par une virgule", () => {
    expect(formatDateTimeFr(parisSummerInstant(2026, 8, 2, 22, 14))).toBe(
      "02 août 2026, 22:14",
    );
  });

  it("rend la variante à point médian utilisée par les indicateurs", () => {
    expect(formatDateTimeDotFr(parisSummerInstant(2026, 8, 2, 22, 14))).toBe(
      "02 août 2026 · 22:14",
    );
  });

  it("interprète les dates du scénario en heure locale de Paris", () => {
    // 22 h 14 à Paris en août correspond à 20 h 14 UTC.
    expect(parisSummerInstant(2026, 8, 2, 22, 14).toISOString()).toBe(
      "2026-08-02T20:14:00.000Z",
    );
  });

  it("produit un rendu identique quel que soit le fuseau du serveur", () => {
    // Le formatage force explicitement Europe/Paris : un même instant s'affiche
    // de la même façon partout, ce qui évite toute divergence entre le rendu
    // serveur et le rendu navigateur.
    const instant = new Date("2026-07-20T21:02:00.000Z");

    expect(formatDateTimeFr(instant)).toBe("20 juillet 2026, 23:02");
  });
});
