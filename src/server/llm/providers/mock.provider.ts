import type { AiAnalysisResponse } from "@/server/llm/schema";
import type {
  LlmPayload,
  LlmProvider,
  LlmProviderStatus,
} from "@/server/llm/types";

/**
 * Fournisseur de démonstration.
 *
 * Il est pleinement fonctionnel et déterministe : la réponse est construite à
 * partir de la charge utile, sans appel réseau. C'est le fournisseur par
 * défaut, ce qui garantit que ClevoGuard reste utilisable sans modèle installé
 * ni clé d'API — exigence explicite de la Phase 5.
 */

const priorityBySeverity: Record<string, AiAnalysisResponse["priority"]> = {
  CRITICAL: "URGENT",
  HIGH: "HIGH",
  MEDIUM: "NORMAL",
  LOW: "LOW",
  INFO: "LOW",
};

const severityLabels: Record<string, string> = {
  CRITICAL: "critique",
  HIGH: "élevée",
  MEDIUM: "moyenne",
  LOW: "faible",
  INFO: "informative",
};

function buildResponse(payload: LlmPayload): AiAnalysisResponse {
  const { asset, finding } = payload;
  const severity = severityLabels[finding.severity] ?? "indéterminée";
  const score = finding.cvss === null ? "non renseigné" : `${finding.cvss}/10`;
  const cves =
    finding.cves.length > 0 ? finding.cves.join(", ") : "aucun CVE associé";
  const protocol = finding.protocol.toLowerCase();

  return {
    assumptions: [
      "Analyse produite par le fournisseur de démonstration, sans modèle de langage.",
      "Le périmètre métier réel de l’actif n’est pas connu de l’analyse.",
    ],
    businessImpact: `L’actif ${asset.alias} est classé « ${asset.criticality} » en environnement ${asset.environment}. Une exploitation de « ${finding.title} » y aurait un impact proportionné à cette criticité : interruption de service, atteinte à l’intégrité des données traitées, ou exposition d’informations selon le service concerné.`,
    confidence: 0.55,
    humanValidationRequired: true,
    priority: priorityBySeverity[finding.severity] ?? "NORMAL",
    remediationSteps: [
      `Confirmer la présence du constat sur ${asset.alias} (${finding.port}/${protocol}).`,
      "Appliquer le correctif éditeur ou la configuration durcie recommandée.",
      "Redémarrer le service concerné pendant une fenêtre de maintenance validée.",
      "Relancer un scan de validation ciblé et vérifier la disparition du constat.",
    ],
    riskExplanation: `Le constat est de sévérité ${severity} (CVSS ${score}, ${cves}). Le service ${finding.service ?? "concerné"} est exposé sur le port ${finding.port} en ${finding.protocol}, ce qui rend la faiblesse atteignable depuis le périmètre couvert par le scan.`,
    summary: `« ${finding.title} » affecte l’actif ${asset.alias}. La sévérité relevée est ${severity} et le constat est actuellement au statut ${finding.remediationStatus}.`,
    technicalExplanation: `Le test a identifié « ${finding.title} » sur le port ${finding.port}/${protocol} de ${asset.alias}, exécutant ${asset.operatingSystem}. Description issue du rapport : ${finding.description}`,
  };
}

export function createMockProvider(): LlmProvider {
  return {
    model: "clevoguard-mock",
    name: "mock",
    async checkHealth(): Promise<LlmProviderStatus> {
      return {
        keyHint: null,
        lastCheckedAt: new Date(),
        message:
          "Fournisseur de démonstration actif. Les réponses sont générées localement, sans modèle de langage.",
        model: "clevoguard-mock",
        provider: "mock",
        reachable: true,
      };
    },
    async generate(payload) {
      const startedAt = Date.now();

      return {
        durationMs: Date.now() - startedAt,
        raw: JSON.stringify(buildResponse(payload)),
      };
    },
  };
}
