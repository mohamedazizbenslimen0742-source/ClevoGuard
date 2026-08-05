import type { AiAnalysisType } from "@/generated/prisma/enums";

/**
 * Contrat commun à tous les fournisseurs de modèle.
 *
 * L'abstraction est volontairement étroite : une seule opération de génération
 * structurée et une vérification de disponibilité. ClevoGuard n'expose pas de
 * dialogue libre, il n'y a donc aucune raison d'offrir une API de conversation
 * générale.
 */

/** Charge utile transmise au modèle. Elle ne contient que des alias. */
export interface LlmPayload {
  action: AiAnalysisType;
  asset: {
    alias: string;
    criticality: string;
    environment: string;
    operatingSystem: string;
  };
  finding: {
    cves: string[];
    cvss: number | null;
    description: string;
    port: string;
    protocol: string;
    remediationStatus: string;
    service: string | null;
    severity: string;
    title: string;
  };
  /** Renseigné pour les actions portant sur un scan entier. */
  scan?: {
    criticalCount: number;
    findingCount: number;
    highCount: number;
    name: string;
  };
}

/** Réponse structurée attendue, avant validation. */
export interface LlmGenerationResult {
  /** Durée de la génération, en millisecondes. */
  durationMs: number;
  /** Contenu brut renvoyé par le modèle, avant analyse JSON. */
  raw: string;
}

export interface LlmProviderStatus {
  /** Indice non secret permettant de reconnaître la clé configurée. */
  keyHint: string | null;
  lastCheckedAt: Date | null;
  message: string;
  model: string;
  provider: string;
  reachable: boolean;
}

export interface LlmProvider {
  /**
   * Vérifie la disponibilité du fournisseur. Ne doit jamais lever : un
   * fournisseur injoignable est un état, pas une erreur applicative.
   */
  checkHealth: () => Promise<LlmProviderStatus>;
  /** Génère une réponse structurée à partir d'une charge utile anonymisée. */
  generate: (
    payload: LlmPayload,
    systemPrompt: string,
    userPrompt: string,
    signal: AbortSignal,
  ) => Promise<LlmGenerationResult>;
  readonly model: string;
  readonly name: string;
}
