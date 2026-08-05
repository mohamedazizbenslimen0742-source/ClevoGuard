import { describe, expect, it } from "vitest";

import { lookupDigest, open, seal } from "@/server/anonymization/cipher";

const SECRET = "secret-de-test-suffisamment-long-pour-hmac";
const OTHER_SECRET = "un-autre-secret-tout-aussi-long-pour-hmac";

describe("empreinte de recherche", () => {
  it("est déterministe pour une même valeur", () => {
    expect(lookupDigest(SECRET, "10.10.20.11")).toBe(
      lookupDigest(SECRET, "10.10.20.11"),
    );
  });

  it("ignore la casse, garantissant un alias unique par hôte", () => {
    expect(lookupDigest(SECRET, "Web01.Lab.Invalid")).toBe(
      lookupDigest(SECRET, "web01.lab.invalid"),
    );
  });

  it("distingue deux valeurs différentes", () => {
    expect(lookupDigest(SECRET, "10.10.20.11")).not.toBe(
      lookupDigest(SECRET, "10.10.20.12"),
    );
  });

  it("dépend du secret : deux déploiements ne partagent pas d’empreinte", () => {
    expect(lookupDigest(SECRET, "10.10.20.11")).not.toBe(
      lookupDigest(OTHER_SECRET, "10.10.20.11"),
    );
  });
});

describe("scellement des valeurs d’origine", () => {
  it("restitue la valeur d’origine après déchiffrement", () => {
    expect(open(SECRET, seal(SECRET, "10.10.20.11"))).toBe("10.10.20.11");
  });

  it("produit un chiffré différent à chaque appel", () => {
    // Le vecteur d'initialisation est aléatoire : deux scellements d'une même
    // valeur ne doivent pas être corrélables.
    expect(seal(SECRET, "10.10.20.11").cipher).not.toBe(
      seal(SECRET, "10.10.20.11").cipher,
    );
  });

  it("refuse un chiffré altéré plutôt que de renvoyer une valeur douteuse", () => {
    const sealed = seal(SECRET, "10.10.20.11");

    expect(
      open(SECRET, { ...sealed, tag: seal(SECRET, "autre").tag }),
    ).toBeNull();
  });

  it("refuse le déchiffrement avec un secret différent", () => {
    expect(open(OTHER_SECRET, seal(SECRET, "10.10.20.11"))).toBeNull();
  });
});
