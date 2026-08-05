import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "@/server/auth/password";

describe("hashPassword", () => {
  it("produit une empreinte autodescriptive sans exposer le mot de passe", async () => {
    const hash = await hashPassword("Correct H0rse Battery!");

    expect(hash.startsWith("scrypt$65536$8$1$")).toBe(true);
    expect(hash.split("$")).toHaveLength(6);
    expect(hash).not.toContain("Correct H0rse Battery!");
  });

  it("génère un sel différent à chaque appel", async () => {
    const [first, second] = await Promise.all([
      hashPassword("identique"),
      hashPassword("identique"),
    ]);

    expect(first).not.toBe(second);
  });
});

describe("verifyPassword", () => {
  it("accepte le mot de passe d’origine", async () => {
    const hash = await hashPassword("Mot de passe valide 42");

    await expect(verifyPassword("Mot de passe valide 42", hash)).resolves.toBe(
      true,
    );
  });

  it("refuse un mot de passe erroné", async () => {
    const hash = await hashPassword("Mot de passe valide 42");

    await expect(verifyPassword("Mot de passe valide 43", hash)).resolves.toBe(
      false,
    );
  });

  it("refuse sans lever d’exception lorsque l’empreinte est malformée", async () => {
    for (const malformed of [
      "",
      "scrypt$",
      "bcrypt$65536$8$1$c2VsCg==$aGFzaAo=",
      "scrypt$abc$8$1$c2VsCg==$aGFzaAo=",
      "scrypt$1$8$1$c2VsCg==$aGFzaAo=",
    ]) {
      await expect(verifyPassword("peu importe", malformed)).resolves.toBe(
        false,
      );
    }
  });

  it("accepte les formes Unicode équivalentes", async () => {
    // « é » précomposé (U+00E9) et décomposé (e + U+0301) doivent être
    // acceptés indifféremment, sans quoi la disposition du clavier changerait
    // le résultat de la connexion.
    const hash = await hashPassword("clé secrete");

    await expect(verifyPassword("clé secrete", hash)).resolves.toBe(true);
  });
});
