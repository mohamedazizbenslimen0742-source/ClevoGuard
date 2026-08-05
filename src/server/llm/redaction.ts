import type { AiAnalysisType } from "@/generated/prisma/enums";
import { validationFailed } from "@/server/errors";
import type { LlmPayload } from "@/server/llm/types";

/**
 * Construction et vérification de la charge utile transmise au modèle.
 *
 * C'est le point de contrôle décisif de la Phase 5 : aucune donnée ne quitte
 * ClevoGuard sans passer par `assertAliasesOnly`. La vérification porte sur la
 * charge **sérialisée**, et non sur une liste de champs connus — un identifiant
 * glissé dans une description libre est donc détecté au même titre qu'un champ
 * structuré oublié.
 */

/** Longueurs maximales transmises au modèle, par champ. */
const LIMITS = {
  cves: 12,
  description: 4000,
  title: 300,
} as const;

/**
 * Une adresse IPv4 n'est reconnue que si elle n'est pas enchâssée dans une
 * séquence pointée plus longue. Sans cette précaution, l'OID d'un test NVT
 * (`1.3.6.1.4.1.25623…`) produirait un faux positif : ses quatre premiers
 * segments forment une adresse syntaxiquement valide.
 *
 * La condition de fin distingue un point suivi d'un chiffre — donc la suite
 * d'un OID — d'un point de ponctuation. Une adresse en fin de phrase
 * (« … sur 10.10.20.11. ») doit rester détectée : la manquer serait un faux
 * négatif, c'est-à-dire une fuite.
 */
const IPV4 = /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?!\.?\d)/g;
const IPV6 = /\b(?:[0-9A-Fa-f]{1,4}:){2,7}[0-9A-Fa-f]{1,4}\b/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
/**
 * Un nom pleinement qualifié se termine par une étiquette exclusivement
 * alphabétique. Les versions logicielles (`nginx 1.22.1`, `OpenSSH 8.9p1`) et
 * les OID n'en comportent pas : ils ne sont donc pas confondus avec des noms
 * d'hôte et restent transmis au modèle — ce sont des informations techniques
 * nécessaires à l'analyse, pas des identifiants.
 */
const FQDN = /\b(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}\b/g;

function isIpv4(value: string): boolean {
  return value.split(".").every((part) => {
    const octet = Number.parseInt(part, 10);

    return octet >= 0 && octet <= 255;
  });
}

/**
 * Relève les identifiants bruts présents dans un texte. Exposée pour les tests,
 * qui doivent pouvoir démontrer la détection champ par champ.
 */
export function findRawIdentifiers(text: string): string[] {
  const found: string[] = [];

  for (const match of text.matchAll(EMAIL)) found.push(match[0]);
  for (const match of text.matchAll(IPV4)) {
    if (isIpv4(match[0])) found.push(match[0]);
  }
  for (const match of text.matchAll(IPV6)) found.push(match[0]);
  for (const match of text.matchAll(FQDN)) {
    // Une adresse e-mail contient un domaine : il a déjà été relevé.
    if (!found.some((existing) => existing.includes(match[0]))) {
      found.push(match[0]);
    }
  }

  return found;
}

/**
 * Refuse toute charge utile contenant encore un identifiant brut.
 *
 * L'échec est volontairement bloquant plutôt que corrigé à la volée : une fuite
 * détectée signale un défaut d'anonymisation en amont, qui doit être corrigé et
 * non masqué.
 */
export function assertAliasesOnly(payload: LlmPayload): void {
  const leaked = findRawIdentifiers(JSON.stringify(payload));

  if (leaked.length > 0) {
    // Le message ne cite aucune valeur : le journal ne doit pas devenir le
    // véhicule de la fuite qu'il signale.
    throw validationFailed(
      `La charge destinée au modèle contient ${leaked.length} identifiant(s) non anonymisé(s) : envoi interrompu.`,
    );
  }
}

function clamp(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max)}…`;
}

export interface PayloadSource {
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
  scan?: {
    criticalCount: number;
    findingCount: number;
    highCount: number;
    name: string;
  };
}

/**
 * Assemble la charge minimale nécessaire à l'action demandée.
 *
 * Seuls les champs utiles au raisonnement sont retenus : ni identifiant
 * interne, ni preuve brute, ni horodatage, ni propriétaire. Ce qui n'est pas
 * indispensable n'est pas transmis.
 */
export function buildPayload(source: PayloadSource): LlmPayload {
  const payload: LlmPayload = {
    action: source.action,
    asset: {
      alias: source.asset.alias,
      criticality: source.asset.criticality,
      environment: source.asset.environment,
      operatingSystem: clamp(source.asset.operatingSystem, 120),
    },
    finding: {
      cves: source.finding.cves.slice(0, LIMITS.cves),
      cvss: source.finding.cvss,
      description: clamp(source.finding.description, LIMITS.description),
      port: source.finding.port,
      protocol: source.finding.protocol,
      remediationStatus: source.finding.remediationStatus,
      service: source.finding.service,
      severity: source.finding.severity,
      title: clamp(source.finding.title, LIMITS.title),
    },
  };

  if (source.scan) {
    payload.scan = {
      criticalCount: source.scan.criticalCount,
      findingCount: source.scan.findingCount,
      highCount: source.scan.highCount,
      name: clamp(source.scan.name, 200),
    };
  }

  return payload;
}
