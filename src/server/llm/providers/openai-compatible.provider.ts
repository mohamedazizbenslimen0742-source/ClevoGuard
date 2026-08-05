import type {
  LlmPayload,
  LlmProvider,
  LlmProviderStatus,
} from "@/server/llm/types";

/**
 * Fournisseur compatible OpenAI.
 *
 * Une seule implémentation couvre l'ensemble des services exposant l'API
 * `/v1/chat/completions` : OpenAI, Mistral, Groq, LM Studio, vLLM… Seules
 * l'URL de base et la clé changent, toutes deux lues côté serveur.
 *
 * Ce chemin transmet la charge utile à un tiers. Elle est anonymisée, mais la
 * nature même des constats reste sensible : Ollama demeure le choix recommandé
 * pour un déploiement réel.
 */

interface ChatCompletionResponse {
  choices?: { message?: { content?: string } }[];
}

export interface OpenAiCompatibleOptions {
  apiKey: string;
  baseUrl: string;
  model: string;
  providerName: string;
}

/**
 * Indice non secret permettant de reconnaître la clé configurée sans jamais la
 * divulguer : seuls les quatre derniers caractères sont conservés.
 */
export function buildKeyHint(apiKey: string): string {
  return `••••${apiKey.slice(-4)}`;
}

export function createOpenAiCompatibleProvider({
  apiKey,
  baseUrl,
  model,
  providerName,
}: OpenAiCompatibleOptions): LlmProvider {
  const root = baseUrl.replace(/\/+$/, "");
  const authorization = { authorization: `Bearer ${apiKey}` };

  return {
    model,
    name: providerName,

    async checkHealth(): Promise<LlmProviderStatus> {
      const base: Omit<LlmProviderStatus, "message" | "reachable"> = {
        keyHint: buildKeyHint(apiKey),
        lastCheckedAt: new Date(),
        model,
        provider: providerName,
      };

      try {
        const response = await fetch(`${root}/models`, {
          headers: authorization,
          signal: AbortSignal.timeout(5000),
        });

        return {
          ...base,
          message: response.ok
            ? "Fournisseur joignable et clé acceptée."
            : `Le fournisseur a répondu ${response.status}.`,
          reachable: response.ok,
        };
      } catch {
        return {
          ...base,
          message: `Fournisseur injoignable sur ${root}.`,
          reachable: false,
        };
      }
    },

    async generate(_payload: LlmPayload, systemPrompt, userPrompt, signal) {
      const startedAt = Date.now();

      const response = await fetch(`${root}/chat/completions`, {
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          response_format: { type: "json_object" },
          temperature: 0.2,
        }),
        headers: { ...authorization, "content-type": "application/json" },
        method: "POST",
        signal,
      });

      if (!response.ok) {
        // Le corps de la réponse n'est pas relayé : il pourrait contenir un
        // écho de la requête, donc de la charge utile.
        throw new Error(`Le fournisseur a répondu ${response.status}.`);
      }

      const body = (await response.json()) as ChatCompletionResponse;

      return {
        durationMs: Date.now() - startedAt,
        raw: body.choices?.[0]?.message?.content ?? "",
      };
    },
  };
}
