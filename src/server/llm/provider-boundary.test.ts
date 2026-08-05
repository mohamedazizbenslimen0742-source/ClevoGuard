import { describe, expect, it } from "vitest";

import { buildUserPrompt, SYSTEM_PROMPT } from "@/server/llm/prompts";
import { createMockProvider } from "@/server/llm/providers/mock.provider";
import {
  assertAliasesOnly,
  buildPayload,
  findRawIdentifiers,
} from "@/server/llm/redaction";
import { aiAnalysisResponseSchema } from "@/server/llm/schema";
import type { LlmPayload, LlmProvider } from "@/server/llm/types";

/**
 * Vérification à la frontière du fournisseur.
 *
 * Ces tests n'inspectent pas une fonction interne mais **ce qu'un fournisseur
 * reçoit réellement** : charge utile et invites sérialisées. C'est la preuve
 * demandée par la Phase 5 — aucune adresse, aucun domaine, aucun nom d'hôte et
 * aucun identifiant d'utilisateur ne franchit cette frontière.
 */

interface Captured {
  payload: LlmPayload;
  systemPrompt: string;
  userPrompt: string;
}

function createSpyProvider(captured: Captured[]): LlmProvider {
  const inner = createMockProvider();

  return {
    model: "spy",
    name: "spy",
    checkHealth: inner.checkHealth,
    async generate(payload, systemPrompt, userPrompt, signal) {
      captured.push({ payload, systemPrompt, userPrompt });

      return inner.generate(payload, systemPrompt, userPrompt, signal);
    },
  };
}

/**
 * Constat tel qu'il existe en base après la Phase 4 : les identifiants ont déjà
 * été remplacés par des alias, mais le contenu technique est conservé.
 */
function storedFinding(): LlmPayload {
  return buildPayload({
    action: "REMEDIATION_STEPS",
    asset: {
      alias: "ASSET-001",
      criticality: "CRITICAL",
      environment: "Production",
      operatingSystem: "Ubuntu Server 22.04 LTS",
    },
    finding: {
      cves: ["CVE-2024-6387"],
      cvss: 9.8,
      description:
        "Le service SSH exposé par HOST-001 (nom d’hôte HOSTNAME-001, portail DOMAIN-001) présente une version vulnérable. Contact déclaré : USER-001.",
      port: "22",
      protocol: "TCP",
      remediationStatus: "TO_FIX",
      service: "OpenSSH 8.9p1",
      severity: "CRITICAL",
      title: "RegreSSHion — OpenSSH",
    },
  });
}

async function capture(): Promise<Captured> {
  const captured: Captured[] = [];
  const provider = createSpyProvider(captured);
  const payload = storedFinding();

  await provider.generate(
    payload,
    SYSTEM_PROMPT,
    buildUserPrompt(payload),
    AbortSignal.timeout(1000),
  );

  const entry = captured[0];
  if (!entry) throw new Error("le fournisseur n’a rien reçu");

  return entry;
}

describe("frontière du fournisseur", () => {
  it("ne transmet aucun identifiant brut dans la charge utile", async () => {
    const entry = await capture();

    expect(findRawIdentifiers(JSON.stringify(entry.payload))).toEqual([]);
  });

  it("ne transmet aucun identifiant brut dans les invites", async () => {
    const entry = await capture();

    // L'invite utilisateur intègre la charge sérialisée : elle doit être
    // inspectée au même titre que la charge elle-même.
    expect(findRawIdentifiers(entry.userPrompt)).toEqual([]);
    expect(findRawIdentifiers(entry.systemPrompt)).toEqual([]);
  });

  it("conserve les alias, qui portent le sens de l’analyse", async () => {
    const entry = await capture();

    expect(entry.userPrompt).toContain("ASSET-001");
    expect(entry.userPrompt).toContain("HOST-001");
    expect(entry.userPrompt).toContain("DOMAIN-001");
    expect(entry.userPrompt).toContain("USER-001");
  });

  it("conserve les informations techniques nécessaires au raisonnement", async () => {
    const entry = await capture();

    // Une version logicielle n'est pas un identifiant : la retirer priverait
    // l'analyse de l'essentiel.
    expect(entry.userPrompt).toContain("OpenSSH 8.9p1");
    expect(entry.userPrompt).toContain("CVE-2024-6387");
  });

  it("interrompt l’envoi si un identifiant a survécu en amont", () => {
    const leaking = buildPayload({
      action: "SIMPLE_EXPLANATION",
      asset: {
        alias: "ASSET-001",
        criticality: "HIGH",
        environment: "Production",
        operatingSystem: "Debian 12",
      },
      finding: {
        cves: [],
        cvss: 7.5,
        description: "Service joignable sur 10.10.20.11.",
        port: "443",
        protocol: "TCP",
        remediationStatus: "NEW",
        service: "HTTPS",
        severity: "HIGH",
        title: "Suites TLS faibles",
      },
    });

    expect(() => assertAliasesOnly(leaking)).toThrow();
  });
});

describe("réponse du fournisseur de démonstration", () => {
  it("satisfait le schéma strict attendu", async () => {
    const provider = createMockProvider();
    const payload = storedFinding();

    const result = await provider.generate(
      payload,
      SYSTEM_PROMPT,
      buildUserPrompt(payload),
      AbortSignal.timeout(1000),
    );

    expect(
      aiAnalysisResponseSchema.safeParse(JSON.parse(result.raw)).success,
    ).toBe(true);
  });

  it("ramène une confiance exprimée en pourcentage à l’échelle attendue", () => {
    // Observé avec qwen2.5:7b-instruct : le modèle renvoie « 100 » là où la
    // consigne demande une valeur entre 0 et 1. L'écart de format ne doit pas
    // invalider une analyse par ailleurs correcte.
    const parsed = aiAnalysisResponseSchema.parse({
      assumptions: [],
      businessImpact: "Impact",
      confidence: 100,
      humanValidationRequired: true,
      priority: "URGENT",
      remediationSteps: ["Corriger"],
      riskExplanation: "Risque",
      summary: "Résumé",
      technicalExplanation: "Technique",
    });

    expect(parsed.confidence).toBe(1);
  });

  it("préserve une confiance déjà exprimée entre 0 et 1", () => {
    const parsed = aiAnalysisResponseSchema.parse({
      assumptions: [],
      businessImpact: "Impact",
      confidence: 0.55,
      humanValidationRequired: true,
      priority: "NORMAL",
      remediationSteps: ["Corriger"],
      riskExplanation: "Risque",
      summary: "Résumé",
      technicalExplanation: "Technique",
    });

    expect(parsed.confidence).toBe(0.55);
  });

  it("exige toujours une validation humaine", async () => {
    const provider = createMockProvider();
    const payload = storedFinding();

    const result = await provider.generate(
      payload,
      SYSTEM_PROMPT,
      buildUserPrompt(payload),
      AbortSignal.timeout(1000),
    );

    expect(
      aiAnalysisResponseSchema.parse(JSON.parse(result.raw))
        .humanValidationRequired,
    ).toBe(true);
  });
});
