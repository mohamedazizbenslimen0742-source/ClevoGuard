import { describe, expect, it } from "vitest";

import {
  createRateLimiter,
  loginOriginRateLimiter,
  loginRateLimiter,
} from "@/server/auth/rate-limit";

describe("createRateLimiter", () => {
  it("autorise les tentatives jusqu’à la limite puis les refuse", () => {
    const limiter = createRateLimiter({ limit: 3, windowMs: 1000 });

    expect(limiter.check("cle", 0).allowed).toBe(true);
    expect(limiter.check("cle", 10).allowed).toBe(true);
    expect(limiter.check("cle", 20).allowed).toBe(true);
    expect(limiter.check("cle", 30).allowed).toBe(false);
  });

  it("indique le délai restant avant la prochaine tentative", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });

    limiter.check("cle", 0);
    const blocked = limiter.check("cle", 400);

    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(600);
  });

  it("libère la fenêtre une fois celle-ci écoulée", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });

    limiter.check("cle", 0);
    expect(limiter.check("cle", 500).allowed).toBe(false);
    expect(limiter.check("cle", 1500).allowed).toBe(true);
  });

  it("isole les compteurs par clé", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });

    expect(limiter.check("premiere", 0).allowed).toBe(true);
    expect(limiter.check("seconde", 0).allowed).toBe(true);
  });

  it("remet la clé à zéro après une connexion réussie", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });

    limiter.check("cle", 0);
    limiter.reset("cle");

    expect(limiter.check("cle", 10).allowed).toBe(true);
  });
});

describe("fenêtres de connexion", () => {
  it("borne l’acharnement sur un compte donné", () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect(loginRateLimiter.check("origine-a:compte-a", 0).allowed).toBe(
        true,
      );
    }

    expect(loginRateLimiter.check("origine-a:compte-a", 0).allowed).toBe(false);
  });

  it("n’oppose pas la fenêtre par couple à une pulvérisation", () => {
    /*
     * Ce test décrit une limite réelle plutôt qu'une garantie : en changeant
     * d'adresse visée, un attaquant ouvre un compteur neuf à chaque essai. La
     * fenêtre par couple ne peut donc rien contre la pulvérisation, et c'est
     * précisément la raison d'être de la fenêtre par origine.
     */
    for (let account = 0; account < 40; account += 1) {
      expect(
        loginRateLimiter.check(`origine-b:compte-${account}`, 0).allowed,
      ).toBe(true);
    }
  });

  it("borne le volume total issu d’une même origine", () => {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      expect(loginOriginRateLimiter.check("origine-c", 0).allowed).toBe(true);
    }

    // Au-delà, l'origine est freinée quelle que soit l'adresse visée.
    expect(loginOriginRateLimiter.check("origine-c", 0).allowed).toBe(false);
  });

  it("laisse les origines indépendantes les unes des autres", () => {
    // Saturer une origine ne doit pas priver les autres postes d'accès.
    for (let attempt = 0; attempt < 61; attempt += 1) {
      loginOriginRateLimiter.check("origine-saturee", 0);
    }

    expect(loginOriginRateLimiter.check("origine-saine", 0).allowed).toBe(true);
  });
});
