import type { Priority, Severity } from "@/generated/prisma/enums";

/**
 * Normalisation des valeurs issues d'un rapport OpenVAS.
 *
 * Toute valeur reçue est considérée comme non fiable : chaque fonction accepte
 * une chaîne arbitraire (ou absente) et renvoie soit une valeur validée, soit
 * `null`. Aucune ne lève d'exception, afin qu'un champ aberrant n'interrompe
 * jamais l'import complet.
 */

/** Score CVSS valide : nombre fini compris entre 0 et 10. */
export function normalizeSeverityScore(raw: string | undefined): number | null {
  if (raw === undefined) return null;

  const value = Number.parseFloat(raw.trim());

  if (!Number.isFinite(value)) return null;
  // OpenVAS utilise des scores négatifs (-1, -99) pour les entrées de journal
  // et les faux positifs : ce ne sont pas des sévérités exploitables.
  if (value < 0 || value > 10) return null;

  return Math.round(value * 10) / 10;
}

/** Seuils CVSS usuels, appliqués au score normalisé. */
export function severityFromScore(score: number): Severity {
  if (score >= 9) return "CRITICAL";
  if (score >= 7) return "HIGH";
  if (score >= 4) return "MEDIUM";
  if (score > 0) return "LOW";

  return "INFO";
}

const threatToSeverity: Record<string, Severity> = {
  critical: "CRITICAL",
  high: "HIGH",
  medium: "MEDIUM",
  low: "LOW",
  log: "INFO",
  debug: "INFO",
  alarm: "HIGH",
  "false positive": "INFO",
};

/** Repli lorsqu'aucun score numérique n'est exploitable. */
export function severityFromThreat(raw: string | undefined): Severity | null {
  if (raw === undefined) return null;

  return threatToSeverity[raw.trim().toLowerCase()] ?? null;
}

const priorityBySeverity: Record<Severity, Priority> = {
  CRITICAL: "URGENT",
  HIGH: "HIGH",
  MEDIUM: "NORMAL",
  LOW: "LOW",
  INFO: "LOW",
};

export function priorityFromSeverity(severity: Severity): Priority {
  return priorityBySeverity[severity];
}

export interface NormalizedPort {
  port: string;
  protocol: string;
}

/**
 * OpenVAS exprime le port sous la forme `443/tcp`, `general/tcp` ou encore
 * `443/tcp (IANA: https)`. Le protocole est normalisé en majuscules ; un port
 * absent devient `general`, valeur employée par OpenVAS lui-même.
 */
export function normalizePort(raw: string | undefined): NormalizedPort {
  const fallback: NormalizedPort = { port: "general", protocol: "TCP" };

  if (raw === undefined) return fallback;

  const trimmed = raw.trim();
  if (trimmed.length === 0) return fallback;

  const head = trimmed.split(" ")[0] ?? "";
  const [portPart = "", protocolPart = ""] = head.split("/");
  const port = portPart.trim();
  const protocol = protocolPart.trim().toUpperCase();

  return {
    port: port.length > 0 ? port : fallback.port,
    protocol: protocol.length > 0 ? protocol : fallback.protocol,
  };
}

/** Qualité de détection OpenVAS : pourcentage entier entre 0 et 100. */
export function normalizeQod(raw: string | undefined): number | null {
  if (raw === undefined) return null;

  const value = Number.parseInt(raw.trim(), 10);

  if (!Number.isSafeInteger(value) || value < 0 || value > 100) return null;

  return value;
}

const CVE_PATTERN = /^CVE-\d{4}-\d{4,}$/i;

/** Conserve les seuls identifiants CVE bien formés, dédupliqués. */
export function normalizeCves(candidates: readonly string[]): string[] {
  const seen = new Set<string>();

  for (const candidate of candidates) {
    const value = candidate.trim().toUpperCase();
    if (CVE_PATTERN.test(value)) seen.add(value);
  }

  return [...seen];
}

/**
 * Les métadonnées NVT sont encodées dans un attribut unique, sous la forme
 * `cle=valeur|cle=valeur`. Une valeur peut elle-même contenir des `=`.
 */
export function parseNvtTags(raw: string | undefined): Record<string, string> {
  if (raw === undefined) return {};

  const tags: Record<string, string> = {};

  for (const segment of raw.split("|")) {
    const separator = segment.indexOf("=");
    if (separator <= 0) continue;

    const key = segment.slice(0, separator).trim().toLowerCase();
    const value = segment.slice(separator + 1).trim();

    if (key.length > 0 && value.length > 0) tags[key] = value;
  }

  return tags;
}

/** Date ISO-8601 valide, ou `null`. */
export function normalizeDate(raw: string | undefined): Date | null {
  if (raw === undefined) return null;

  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;

  const value = new Date(trimmed);

  return Number.isNaN(value.getTime()) ? null : value;
}

const TAB = 9;
const LINE_FEED = 10;
const CARRIAGE_RETURN = 13;
const SPACE = 32;
const DELETE = 127;

/**
 * Retire les caracteres de controle, en preservant tabulation et sauts de
 * ligne. Le filtrage se fait par code de caractere plutot que par expression
 * reguliere : la classe de caracteres correspondante s ecrit avec des octets
 * non imprimables, qui survivent mal aux copies successives du fichier source.
 */
function stripControlCharacters(value: string): string {
  let result = "";

  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    const isControl =
      (code < SPACE &&
        code !== TAB &&
        code !== LINE_FEED &&
        code !== CARRIAGE_RETURN) ||
      code === DELETE;

    if (!isControl) result += character;
  }

  return result;
}

// Construites par code de caractere : aucune sequence d echappement dans la
// source, donc aucun octet non imprimable a preserver.
const HORIZONTAL_SPACES = new RegExp(
  "[" + String.fromCharCode(SPACE, TAB) + "]+",
  "g",
);
const EXCESS_NEWLINES = new RegExp(
  String.fromCharCode(LINE_FEED) + "{3,}",
  "g",
);
const PARAGRAPH_BREAK = String.fromCharCode(LINE_FEED, LINE_FEED);

/** Reduit les espaces multiples et supprime les caracteres de controle. */
export function normalizeText(raw: string | undefined): string | null {
  if (raw === undefined) return null;

  const cleaned = stripControlCharacters(raw)
    .replace(HORIZONTAL_SPACES, " ")
    .replace(EXCESS_NEWLINES, PARAGRAPH_BREAK)
    .trim();

  return cleaned.length > 0 ? cleaned : null;
}
