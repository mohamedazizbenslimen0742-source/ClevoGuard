import { describe, expect, it } from "vitest";

import {
  buildContentSecurityPolicy,
  staticSecurityHeaders,
} from "@/lib/security-headers";

function policy(isDevelopment = false): string {
  return buildContentSecurityPolicy({ isDevelopment, nonce: "n0nc3TEST" });
}

describe("politique de sécurité du contenu", () => {
  it("porte le nonce de la requête sur les scripts", () => {
    expect(policy()).toContain("'nonce-n0nc3TEST'");
  });

  it("n’autorise jamais un script en ligne arbitraire", () => {
    // `'unsafe-inline'` sur les scripts annulerait tout l'intérêt de la
    // politique : c'est exactement le vecteur qu'elle doit fermer.
    const scriptSrc = policy()
      .split("; ")
      .find((directive) => directive.startsWith("script-src"));

    expect(scriptSrc).toBeDefined();
    expect(scriptSrc).not.toContain("'unsafe-inline'");
  });

  it("n’autorise `unsafe-eval` qu’en développement", () => {
    expect(policy(true)).toContain("'unsafe-eval'");
    expect(policy(false)).not.toContain("'unsafe-eval'");
  });

  it("interdit l’encadrement, les objets et la réécriture de base", () => {
    const value = policy();

    expect(value).toContain("frame-ancestors 'none'");
    expect(value).toContain("object-src 'none'");
    expect(value).toContain("base-uri 'self'");
    expect(value).toContain("form-action 'self'");
  });

  it("n’ouvre aucune destination réseau tierce", () => {
    // L'inférence est locale et passe par le serveur : le navigateur n'a
    // aucune raison d'ouvrir une connexion vers un autre hôte.
    expect(policy()).toContain("connect-src 'self'");
  });

  it("n’impose HTTPS qu’en production", () => {
    expect(policy(false)).toContain("upgrade-insecure-requests");
    expect(policy(true)).not.toContain("upgrade-insecure-requests");
  });
});

describe("en-têtes constants", () => {
  function headerValue(isProduction: boolean, key: string): string | undefined {
    return staticSecurityHeaders(isProduction).find(
      (header) => header.key === key,
    )?.value;
  }

  it("refuse l’encadrement et la déduction de type", () => {
    expect(headerValue(false, "X-Frame-Options")).toBe("DENY");
    expect(headerValue(false, "X-Content-Type-Options")).toBe("nosniff");
  });

  it("limite la fuite de référent", () => {
    expect(headerValue(false, "Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
  });

  it("refuse les périphériques sensibles", () => {
    const permissions = headerValue(false, "Permissions-Policy") ?? "";

    expect(permissions).toContain("camera=()");
    expect(permissions).toContain("microphone=()");
    expect(permissions).toContain("geolocation=()");
  });

  it("écarte l’indexation par les moteurs de recherche", () => {
    expect(headerValue(false, "X-Robots-Tag")).toContain("noindex");
  });

  it("n’active HSTS qu’en production", () => {
    // Émettre HSTS en développement rendrait `http://localhost` inaccessible
    // durablement dans le navigateur du développeur.
    expect(headerValue(true, "Strict-Transport-Security")).toContain(
      "max-age=63072000",
    );
    expect(headerValue(false, "Strict-Transport-Security")).toBeUndefined();
  });

  it("ne définit pas la CSP, qui relève du proxy", () => {
    // Deux en-têtes CSP feraient appliquer leur intersection par le
    // navigateur, cassant l'application de façon difficile à diagnostiquer.
    const keys = staticSecurityHeaders(true).map(({ key }) => key);

    expect(keys).not.toContain("Content-Security-Policy");
  });
});
