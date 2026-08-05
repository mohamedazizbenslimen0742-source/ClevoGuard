import { describe, expect, it } from "vitest";

import { isAppError } from "@/server/errors";
import { assertAcceptableUpload, limitedStream } from "@/server/openvas/upload";

async function* chunksOf(sizes: readonly number[]): AsyncGenerator<Uint8Array> {
  for (const size of sizes) yield new Uint8Array(size);
}

async function drain(source: AsyncIterable<Uint8Array>): Promise<number> {
  let total = 0;

  for await (const chunk of source) total += chunk.byteLength;

  return total;
}

describe("contrôle du fichier téléversé", () => {
  it("accepte un rapport XML", () => {
    expect(() =>
      assertAcceptableUpload("rapport.xml", "text/xml"),
    ).not.toThrow();
    expect(() =>
      assertAcceptableUpload("RAPPORT.XML", "application/xml"),
    ).not.toThrow();
  });

  it("tolère un type MIME absent, que certains navigateurs ne renseignent pas", () => {
    expect(() => assertAcceptableUpload("rapport.xml", "")).not.toThrow();
  });

  it("ignore les paramètres accolés au type MIME", () => {
    expect(() =>
      assertAcceptableUpload("rapport.xml", "text/xml; charset=utf-8"),
    ).not.toThrow();
  });

  it("refuse une extension non prise en charge", () => {
    expect(() => assertAcceptableUpload("rapport.pdf", "text/xml")).toThrow();
    expect(() => assertAcceptableUpload("rapport.csv", "text/csv")).toThrow();
  });

  it("refuse un type MIME incohérent", () => {
    try {
      assertAcceptableUpload("rapport.xml", "application/zip");
      throw new Error("le contrôle aurait dû refuser ce fichier");
    } catch (error) {
      expect(isAppError(error)).toBe(true);
    }
  });
});

describe("plafond de taille", () => {
  it("laisse passer un flux sous la limite", async () => {
    expect(await drain(limitedStream(chunksOf([100, 100, 100]), 1000))).toBe(
      300,
    );
  });

  it("interrompt la lecture dès le dépassement", async () => {
    await expect(
      drain(limitedStream(chunksOf([600, 600]), 1000)),
    ).rejects.toSatisfy(
      (error: unknown) => isAppError(error) && error.code === "VALIDATION",
    );
  });

  it("n’absorbe pas le reste du flux après refus", async () => {
    let produced = 0;

    async function* counted(): AsyncGenerator<Uint8Array> {
      for (let index = 0; index < 100; index += 1) {
        produced += 1;
        yield new Uint8Array(500);
      }
    }

    await expect(drain(limitedStream(counted(), 1000))).rejects.toThrow();

    // La source est abandonnée dès le dépassement : le fichier entier n'est
    // jamais lu, et encore moins mis en mémoire.
    expect(produced).toBeLessThan(5);
  });
});
