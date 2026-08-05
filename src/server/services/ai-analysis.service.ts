import "server-only";

import { createHash } from "node:crypto";

import type { AiAnalysisType } from "@/generated/prisma/enums";
import { requireApiPermission } from "@/server/auth/guards";
import { createRateLimiter } from "@/server/auth/rate-limit";
import { prisma } from "@/server/db/prisma";
import { notFound, rateLimited } from "@/server/errors";
import { createMockProvider } from "@/server/llm/providers/mock.provider";
import {
  actionLabels,
  buildUserPrompt,
  SYSTEM_PROMPT,
} from "@/server/llm/prompts";
import { assertAliasesOnly, buildPayload } from "@/server/llm/redaction";
import { resolveProvider } from "@/server/llm/registry";
import {
  aiAnalysisResponseSchema,
  extractJsonObject,
  type AiAnalysisResponse,
} from "@/server/llm/schema";
import type { LlmPayload, LlmProvider } from "@/server/llm/types";
import { recordAuditEvent } from "@/server/services/audit.service";

/**
 * Génération d'analyses assistées par IA.
 *
 * Chaque appel suit la même séquence, sans exception possible :
 * autorisation → limitation de débit → lecture du constat côté serveur →
 * construction d'une charge minimale → vérification qu'elle ne contient que des
 * alias → appel du fournisseur sous délai maximal → validation stricte de la
 * réponse → persistance → journal d'audit.
 *
 * La réponse du modèle est traitée comme un contenu non fiable : elle est
 * validée, stockée, affichée — jamais exécutée.
 */

/**
 * Délai maximal d'une génération.
 *
 * Calibré pour l'inférence locale : sur un processeur, un modèle 7B met
 * couramment 60 à 120 secondes à produire une analyse structurée complète. Un
 * délai plus court ferait basculer chaque appel réel sur le repli, ce qui
 * donnerait l'illusion d'un modèle défaillant.
 */
const GENERATION_TIMEOUT_MS = 180_000;

/**
 * L'inférence locale est coûteuse : la limite protège la machine autant qu'un
 * fournisseur distant. Même réserve que pour la connexion — l'état réside en
 * mémoire de processus.
 */
const analysisRateLimiter = createRateLimiter({
  limit: 20,
  windowMs: 10 * 60 * 1000,
});

export interface AiAnalysisView {
  action: AiAnalysisType;
  actionLabel: string;
  content: AiAnalysisResponse;
  /** Vrai lorsque le fournisseur réel a échoué et que la démonstration a pris le relais. */
  fallbackUsed: boolean;
  generatedAt: string;
  model: string;
  provider: string;
  warning: string | null;
}

async function loadFindingContext(organizationId: string, findingId: string) {
  const finding = await prisma.finding.findFirst({
    where: { id: findingId, organizationId },
    select: {
      cves: true,
      cvss: true,
      description: true,
      port: true,
      protocol: true,
      remediationStatus: true,
      service: true,
      severity: true,
      title: true,
      asset: {
        select: {
          alias: true,
          criticality: true,
          environment: true,
          os: true,
        },
      },
    },
  });

  if (!finding) throw notFound("Le constat demandé est introuvable.");

  return finding;
}

/** Analyse la réponse brute et la valide. Renvoie `null` si non conforme. */
function parseResponse(raw: string): AiAnalysisResponse | null {
  const candidate = extractJsonObject(raw);

  if (candidate === null) return null;

  const parsed = aiAnalysisResponseSchema.safeParse(candidate);

  return parsed.success ? parsed.data : null;
}

async function callProvider(
  provider: LlmProvider,
  payload: LlmPayload,
): Promise<AiAnalysisResponse | null> {
  const result = await provider.generate(
    payload,
    SYSTEM_PROMPT,
    buildUserPrompt(payload),
    AbortSignal.timeout(GENERATION_TIMEOUT_MS),
  );

  return parseResponse(result.raw);
}

export interface GenerateAnalysisInput {
  action: AiAnalysisType;
  findingId: string;
}

export async function generateAnalysis({
  action,
  findingId,
}: GenerateAnalysisInput): Promise<AiAnalysisView> {
  const user = await requireApiPermission("ai:generate");

  if (!analysisRateLimiter.check(user.id).allowed) {
    throw rateLimited(
      "Trop d’analyses demandées. Veuillez patienter quelques minutes.",
    );
  }

  const finding = await loadFindingContext(user.organizationId, findingId);

  const payload = buildPayload({
    action,
    asset: {
      alias: finding.asset.alias,
      criticality: finding.asset.criticality,
      environment: finding.asset.environment,
      operatingSystem: finding.asset.os,
    },
    finding: {
      cves: finding.cves,
      cvss: finding.cvss,
      description: finding.description,
      port: finding.port,
      protocol: finding.protocol,
      remediationStatus: finding.remediationStatus,
      service: finding.service,
      severity: finding.severity,
      title: finding.title,
    },
  });

  // Barrière décisive : rien ne part si un identifiant brut a survécu.
  assertAliasesOnly(payload);

  const { provider } = resolveProvider();
  const promptHash = createHash("sha256")
    .update(`${SYSTEM_PROMPT}${buildUserPrompt(payload)}`)
    .digest("hex");

  let content: AiAnalysisResponse | null = null;
  let usedProvider = provider;
  let fallbackUsed = false;
  let warning: string | null = null;

  try {
    content = await callProvider(provider, payload);

    if (content === null) {
      warning =
        "Le modèle a renvoyé une réponse non conforme au format attendu. Une analyse de démonstration est affichée à la place.";
    }
  } catch {
    // Ni la cause ni le corps de l'erreur ne sont relayés : ils pourraient
    // contenir un écho de la charge utile.
    warning =
      "Le fournisseur de modèle est indisponible ou n’a pas répondu dans le délai imparti. Une analyse de démonstration est affichée à la place.";
  }

  if (content === null) {
    // Repli : l'application reste utilisable même quand le modèle échoue.
    fallbackUsed = true;
    usedProvider = createMockProvider();
    content = await callProvider(usedProvider, payload);
  }

  if (content === null) {
    // Inatteignable en pratique : le fournisseur de démonstration est
    // déterministe et produit toujours une réponse conforme.
    throw notFound("Aucune analyse n’a pu être produite.");
  }

  const generatedAt = new Date();

  await prisma.aiAnalysis.create({
    data: {
      organizationId: user.organizationId,
      type: action,
      status: fallbackUsed ? "FAILED" : "SUCCEEDED",
      provider: usedProvider.name,
      model: usedProvider.model,
      findingId,
      promptHash,
      payload: content,
      errorMessage: warning,
      generatedAt,
      humanValidated: false,
    },
  });

  await recordAuditEvent(user, {
    category: "VULNERABILITY",
    action: "ai.analysis.generate",
    label: `Analyse IA « ${actionLabels[action]} » générée`,
    targetType: "Finding",
    targetId: findingId,
    // Aucun contenu d'analyse ici : seulement des métadonnées.
    metadata: {
      provider: usedProvider.name,
      model: usedProvider.model,
      fallbackUsed,
    },
  });

  return {
    action,
    actionLabel: actionLabels[action],
    content,
    fallbackUsed,
    generatedAt: generatedAt.toISOString(),
    model: usedProvider.model,
    provider: usedProvider.name,
    warning,
  };
}
