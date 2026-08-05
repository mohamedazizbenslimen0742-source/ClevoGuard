import { AI_RESPONSE_JSON_SCHEMA } from "@/server/llm/schema";
import type {
  LlmPayload,
  LlmProvider,
  LlmProviderStatus,
} from "@/server/llm/types";

/**
 * Fournisseur Ollama — inférence locale.
 *
 * C'est le fournisseur réel recommandé pour ClevoGuard : la charge utile ne
 * quitte jamais la machine. Pour une plateforme dont les données décrivent les
 * faiblesses exploitables d'un parc, cette garantie est architecturale plutôt
 * que contractuelle, ce qui la rend qualitativement supérieure à toute promesse
 * d'un fournisseur distant.
 *
 * Ollama accepte un schéma JSON dans `format` : la génération est contrainte à
 * une sortie conforme, ce qui rend un modèle de petite taille exploitable pour
 * une réponse lisible par machine. Zod revérifie ensuite de notre côté.
 */

interface OllamaChatResponse {
  message?: { content?: string };
}

interface OllamaTagsResponse {
  models?: { name?: string }[];
}

export interface OllamaProviderOptions {
  baseUrl: string;
  model: string;
}

export function createOllamaProvider({
  baseUrl,
  model,
}: OllamaProviderOptions): LlmProvider {
  const root = baseUrl.replace(/\/+$/, "");

  return {
    model,
    name: "ollama",

    async checkHealth(): Promise<LlmProviderStatus> {
      const base: Omit<LlmProviderStatus, "message" | "reachable"> = {
        // L'inférence locale ne requiert aucune clé : il n'y a donc aucun
        // secret à masquer ni à faire fuir.
        keyHint: null,
        lastCheckedAt: new Date(),
        model,
        provider: "ollama",
      };

      try {
        const response = await fetch(`${root}/api/tags`, {
          signal: AbortSignal.timeout(5000),
        });

        if (!response.ok) {
          return {
            ...base,
            message: `Ollama a répondu ${response.status}.`,
            reachable: false,
          };
        }

        const payload = (await response.json()) as OllamaTagsResponse;
        const installed = (payload.models ?? [])
          .map((entry) => entry.name ?? "")
          .filter((name) => name.length > 0);

        // Ollama nomme parfois un modèle « qwen2.5:7b-instruct-q4_K_M » : la
        // comparaison se fait donc sur le préfixe.
        const present = installed.some((name) => name.startsWith(model));

        return {
          ...base,
          message: present
            ? `Modèle « ${model} » disponible localement.`
            : `Ollama est joignable mais le modèle « ${model} » n’est pas installé. Lancer : ollama pull ${model}`,
          reachable: present,
        };
      } catch {
        return {
          ...base,
          message: `Ollama est injoignable sur ${root}. Vérifier que le service est démarré.`,
          reachable: false,
        };
      }
    },

    async generate(_payload: LlmPayload, systemPrompt, userPrompt, signal) {
      const startedAt = Date.now();

      const response = await fetch(`${root}/api/chat`, {
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          stream: false,
          // Contraint la génération au schéma attendu.
          format: AI_RESPONSE_JSON_SCHEMA,
          options: {
            // Une analyse de sécurité doit être sobre et reproductible : une
            // température basse limite les formulations inventives.
            temperature: 0.2,
          },
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
        signal,
      });

      if (!response.ok) {
        throw new Error(`Ollama a répondu ${response.status}.`);
      }

      const body = (await response.json()) as OllamaChatResponse;

      return {
        durationMs: Date.now() - startedAt,
        raw: body.message?.content ?? "",
      };
    },
  };
}
