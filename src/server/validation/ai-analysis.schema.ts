import { z } from "zod";

/**
 * Requête d'analyse assistée par IA.
 *
 * L'action est contrainte à l'énumération : le client ne peut ni composer une
 * consigne, ni influencer le contexte système. C'est ce qui distingue un
 * assistant encadré d'un dialogue libre.
 */
export const aiAnalysisRequestSchema = z.object({
  action: z.enum([
    "SIMPLE_EXPLANATION",
    "TECHNICAL_EXPLANATION",
    "BUSINESS_IMPACT",
    "REMEDIATION_STEPS",
    "PRIORITY_ESTIMATE",
    "EXECUTIVE_SUMMARY",
    "REMEDIATION_PLAN",
  ]),
  findingId: z.string().min(1).max(64),
});

export type AiAnalysisRequest = z.infer<typeof aiAnalysisRequestSchema>;
