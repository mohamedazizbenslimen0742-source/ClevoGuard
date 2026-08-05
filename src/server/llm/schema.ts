import { z } from "zod";

/**
 * Schéma de la réponse attendue du modèle.
 *
 * Toute sortie de modèle est traitée comme une entrée non fiable : elle est
 * validée avant d'être stockée ou affichée. Une réponse non conforme est
 * rejetée, jamais « rattrapée » silencieusement.
 */
export const aiAnalysisResponseSchema = z.object({
  assumptions: z.array(z.string().max(400)).max(10).default([]),
  businessImpact: z.string().min(1).max(2000),
  /**
   * Certains modèles expriment la confiance en pourcentage malgré la consigne.
   * Une valeur supérieure à 1 est ramenée à l'échelle attendue plutôt que de
   * faire échouer toute l'analyse : c'est un écart de format, pas une erreur
   * de fond.
   */
  confidence: z.preprocess(
    (value) =>
      typeof value === "number" && value > 1 && value <= 100
        ? value / 100
        : value,
    z.number().min(0).max(1),
  ),
  /**
   * Le modèle doit déclarer qu'une validation humaine est nécessaire. Le champ
   * est conservé pour que la réponse reste explicite, mais l'interface affiche
   * l'avertissement quelle que soit sa valeur.
   */
  humanValidationRequired: z.boolean(),
  priority: z.enum(["URGENT", "HIGH", "NORMAL", "LOW"]),
  remediationSteps: z.array(z.string().min(1).max(600)).min(1).max(12),
  riskExplanation: z.string().min(1).max(2000),
  summary: z.string().min(1).max(1200),
  technicalExplanation: z.string().min(1).max(3000),
});

export type AiAnalysisResponse = z.infer<typeof aiAnalysisResponseSchema>;

/**
 * Schéma JSON équivalent, transmis au fournisseur pour contraindre la
 * génération.
 *
 * Ollama et les API compatibles OpenAI acceptent un schéma restreignant la
 * sortie à du JSON conforme. C'est ce qui rend un modèle local de petite taille
 * exploitable pour une sortie lisible par machine : la structure est garantie à
 * la génération, puis revérifiée par Zod de notre côté.
 */
export const AI_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    technicalExplanation: { type: "string" },
    riskExplanation: { type: "string" },
    businessImpact: { type: "string" },
    remediationSteps: { type: "array", items: { type: "string" } },
    priority: { type: "string", enum: ["URGENT", "HIGH", "NORMAL", "LOW"] },
    confidence: { type: "number", minimum: 0, maximum: 1 },
    assumptions: { type: "array", items: { type: "string" } },
    humanValidationRequired: { type: "boolean" },
  },
  required: [
    "summary",
    "technicalExplanation",
    "riskExplanation",
    "businessImpact",
    "remediationSteps",
    "priority",
    "confidence",
    "humanValidationRequired",
  ],
} as const;

/**
 * Extrait l'objet JSON d'une réponse de modèle.
 *
 * Même avec une génération contrainte, certains modèles encadrent leur sortie
 * de texte ou de balises de code. La première accolade équilibrée est donc
 * isolée avant analyse, sans jamais tenter de « réparer » le contenu.
 */
export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) return null;

  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return null;
  }
}
