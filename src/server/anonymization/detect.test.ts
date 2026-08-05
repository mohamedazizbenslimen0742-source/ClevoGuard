import { describe, expect, it } from "vitest";

import {
  detectSensitiveValues,
  replaceDetections,
} from "@/server/anonymization/detect";

describe("détection des identifiants sensibles", () => {
  it("repère une adresse IPv4", () => {
    const detections = detectSensitiveValues(
      "Le service répond sur 10.10.20.11 depuis la sonde.",
    );

    expect(detections).toHaveLength(1);
    expect(detections[0]?.kind).toBe("HOST");
    expect(detections[0]?.value).toBe("10.10.20.11");
  });

  it("rejette une suite de nombres qui n’est pas une adresse valide", () => {
    const detections = detectSensitiveValues("Version 999.999.999.999 du test");

    expect(detections.filter(({ kind }) => kind === "HOST")).toHaveLength(0);
  });

  it("repère une adresse e-mail sans la découper en domaine", () => {
    const detections = detectSensitiveValues("Contact : admin@lab.invalid");

    expect(detections).toHaveLength(1);
    expect(detections[0]?.kind).toBe("USER");
    expect(detections[0]?.value).toBe("admin@lab.invalid");
  });

  it("repère un nom de domaine pleinement qualifié", () => {
    const detections = detectSensitiveValues(
      "Le portail web01.lab.invalid expose le service.",
    );

    expect(detections).toHaveLength(1);
    expect(detections[0]?.kind).toBe("DOMAIN");
    expect(detections[0]?.value).toBe("web01.lab.invalid");
  });

  it("trie les occurrences par position", () => {
    const detections = detectSensitiveValues(
      "hote web01.lab.invalid puis 10.10.20.11 et admin@lab.invalid",
    );
    const positions = detections.map(({ start }) => start);

    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(detections).toHaveLength(3);
  });
});

describe("remplacement des occurrences", () => {
  it("substitue chaque occurrence sans décaler les suivantes", async () => {
    const text = "10.10.20.11 puis 10.10.20.12 et admin@lab.invalid";
    const detections = detectSensitiveValues(text);

    const replaced = await replaceDetections(text, detections, (detection) =>
      Promise.resolve(`<${detection.kind}>`),
    );

    expect(replaced).toBe("<HOST> puis <HOST> et <USER>");
  });

  it("laisse un texte sans occurrence inchangé", async () => {
    const text = "Aucun identifiant sensible dans cette phrase.";

    expect(
      await replaceDetections(text, detectSensitiveValues(text), () =>
        Promise.resolve("X"),
      ),
    ).toBe(text);
  });
});
