import { describe, expect, it } from "vitest";

import { createMockProvider } from "@/server/llm/providers/mock.provider";
import { aiAnalysisResponseSchema } from "@/server/llm/schema";
import type { LlmPayload } from "@/server/llm/types";

/**
 * Mode démonstration.
 *
 * ClevoGuard doit rester pleinement utilisable sans clé d'API et sans serveur
 * d'inférence local. Ces cas le démontrent bout en bout : le fournisseur de
 * démonstration respecte exactement le même contrat qu'un fournisseur réel, y
 * compris la validation stricte de la sortie.
 *
 * Aucun accès réseau n'est nécessaire ici — c'est précisément la propriété
 * vérifiée.
 */

/**
 * Un fournisseur reçoit aussi les gabarits de prompt et un signal d'annulation.
 * Le fournisseur de démonstration ne s'en sert pas, mais il respecte le même
 * contrat qu'un modèle réel — c'est précisément ce que ces cas vérifient.
 */
function args(value: LlmPayload): [LlmPayload, string, string, AbortSignal] {
  return [
    value,
    "contexte système",
    "consigne utilisateur",
    new AbortController().signal,
  ];
}

function payload(overrides: Partial<LlmPayload> = {}): LlmPayload {
  return {
    action: "SIMPLE_EXPLANATION",
    asset: {
      alias: "ASSET-001",
      criticality: "CRITICAL",
      environment: "production",
      operatingSystem: "Debian 12",
    },
    finding: {
      cves: ["CVE-2026-10001"],
      cvss: 9.8,
      description: "Exécution de code à distance avant authentification.",
      port: "22",
      protocol: "tcp",
      remediationStatus: "TO_FIX",
      service: "ssh",
      severity: "CRITICAL",
      title: "Élévation de privilèges sur OpenSSH",
    },
    ...overrides,
  };
}

describe("fournisseur de démonstration", () => {
  it("se déclare joignable sans clé ni service externe", async () => {
    const status = await createMockProvider().checkHealth();

    expect(status.reachable).toBe(true);
    expect(status.provider).toBe("mock");
    // Aucune clé n'est requise : il n'y a donc aucun indice à afficher.
    expect(status.keyHint).toBeNull();
  });

  it("produit une réponse conforme au schéma attendu", async () => {
    const result = await createMockProvider().generate(...args(payload()));
    const parsed = aiAnalysisResponseSchema.safeParse(JSON.parse(result.raw));

    // Le contrat est le même que pour un modèle réel : la sortie est validée,
    // jamais acceptée sur parole.
    expect(parsed.success).toBe(true);
  });

  it("couvre les sept actions prédéfinies", async () => {
    const provider = createMockProvider();

    for (const action of [
      "SIMPLE_EXPLANATION",
      "TECHNICAL_EXPLANATION",
      "BUSINESS_IMPACT",
      "REMEDIATION_STEPS",
      "PRIORITY_ESTIMATE",
      "EXECUTIVE_SUMMARY",
      "REMEDIATION_PLAN",
    ] as const) {
      const result = await provider.generate(...args(payload({ action })));

      expect(
        aiAnalysisResponseSchema.safeParse(JSON.parse(result.raw)).success,
      ).toBe(true);
    }
  });

  it("n’emploie que des alias, jamais un identifiant ni une adresse", async () => {
    const result = await createMockProvider().generate(...args(payload()));

    expect(result.raw).toContain("ASSET-001");
    expect(result.raw).not.toMatch(/\bc[a-z0-9]{24}\b/);
    expect(result.raw).not.toMatch(
      /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?!\.?\d)/,
    );
  });

  it("reste déterministe pour une même entrée", async () => {
    // Une démonstration doit être reproductible : deux exécutions du même
    // scénario ne peuvent pas produire deux discours différents.
    const provider = createMockProvider();
    const first = await provider.generate(...args(payload()));
    const second = await provider.generate(...args(payload()));

    expect(first.raw).toBe(second.raw);
  });

  it("répond sans délai perceptible", async () => {
    // L'absence d'inférence est ce qui rend la démonstration confortable :
    // aucune attente de plusieurs dizaines de secondes.
    const started = Date.now();
    await createMockProvider().generate(...args(payload()));

    expect(Date.now() - started).toBeLessThan(1_000);
  });
});
