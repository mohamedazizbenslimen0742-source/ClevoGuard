import "server-only";

import { getServerEnv } from "@/config/server-env";
import { createMockProvider } from "@/server/llm/providers/mock.provider";
import { createOllamaProvider } from "@/server/llm/providers/ollama.provider";
import { createOpenAiCompatibleProvider } from "@/server/llm/providers/openai-compatible.provider";
import type { LlmProvider, LlmProviderStatus } from "@/server/llm/types";

/**
 * Sélection du fournisseur actif.
 *
 * Principe directeur : une configuration incomplète ne doit jamais empêcher
 * ClevoGuard de fonctionner. Toute anomalie fait basculer sur le fournisseur de
 * démonstration, en conservant la raison du repli pour l'afficher dans
 * l'administration.
 *
 * Points d'extension : Gemini s'ajoute ici comme adaptateur dédié. Mistral,
 * Groq, LM Studio et vLLM sont déjà couverts par le fournisseur compatible
 * OpenAI en changeant simplement `LLM_BASE_URL`.
 */

export interface ResolvedProvider {
  /** Raison du repli sur le fournisseur de démonstration, le cas échéant. */
  fallbackReason: string | null;
  provider: LlmProvider;
}

export function resolveProvider(): ResolvedProvider {
  const env = getServerEnv();

  if (env.LLM_PROVIDER === "ollama") {
    return {
      fallbackReason: null,
      provider: createOllamaProvider({
        baseUrl: env.OLLAMA_BASE_URL,
        model: env.OLLAMA_MODEL,
      }),
    };
  }

  if (env.LLM_PROVIDER === "openai-compatible") {
    const apiKey = env.LLM_API_KEY?.trim();
    const baseUrl = env.LLM_BASE_URL?.trim();
    const model = env.LLM_MODEL?.trim();

    if (!apiKey || !baseUrl || !model) {
      return {
        fallbackReason:
          "Le fournisseur compatible OpenAI est sélectionné mais LLM_API_KEY, LLM_BASE_URL ou LLM_MODEL est absent. Repli sur le fournisseur de démonstration.",
        provider: createMockProvider(),
      };
    }

    return {
      fallbackReason: null,
      provider: createOpenAiCompatibleProvider({
        apiKey,
        baseUrl,
        model,
        providerName: "openai-compatible",
      }),
    };
  }

  return { fallbackReason: null, provider: createMockProvider() };
}

/**
 * Dernier état connu du fournisseur.
 *
 * La vérification interroge le réseau : son résultat est mémorisé pour éviter
 * qu'un affichage de page ne déclenche un appel à chaque rendu.
 */
let cachedStatus: LlmProviderStatus | null = null;
let cachedAt = 0;

const STATUS_TTL_MS = 60_000;

export async function getProviderStatus(
  forceRefresh = false,
): Promise<LlmProviderStatus & { fallbackReason: string | null }> {
  const { fallbackReason, provider } = resolveProvider();
  const expired = Date.now() - cachedAt > STATUS_TTL_MS;

  if (forceRefresh || cachedStatus === null || expired) {
    cachedStatus = await provider.checkHealth();
    cachedAt = Date.now();
  }

  return { ...cachedStatus, fallbackReason };
}

/** Réinitialise l'état mémorisé — utilisé par les tests. */
export function resetProviderStatusCache(): void {
  cachedStatus = null;
  cachedAt = 0;
}
