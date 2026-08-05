import type { AnonymizationKind } from "@/generated/prisma/enums";

/**
 * Détection des identifiants sensibles dans un texte libre.
 *
 * Les champs structurés d'un rapport (hôte, nom d'hôte) sont anonymisés avec
 * un type explicite ; cette détection ne concerne que les descriptions et les
 * preuves, où une adresse ou un domaine peut réapparaître au fil du texte.
 *
 * Le module est volontairement dépourvu d'effet de bord afin d'être testable
 * sans base de données.
 */

export interface Detection {
  end: number;
  kind: AnonymizationKind;
  start: number;
  value: string;
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const IPV6 = /\b(?:[0-9A-Fa-f]{1,4}:){2,7}[0-9A-Fa-f]{1,4}\b/g;
const FQDN = /\b(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}\b/g;

function isIpv4(value: string): boolean {
  const parts = value.split(".");

  if (parts.length !== 4) return false;

  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const octet = Number.parseInt(part, 10);

    return octet >= 0 && octet <= 255;
  });
}

function overlaps(
  detections: readonly Detection[],
  start: number,
  end: number,
): boolean {
  return detections.some(
    (detection) => start < detection.end && end > detection.start,
  );
}

function collect(
  text: string,
  pattern: RegExp,
  kind: AnonymizationKind,
  detections: Detection[],
  accept: (value: string) => boolean = () => true,
): void {
  pattern.lastIndex = 0;

  let match = pattern.exec(text);

  while (match !== null) {
    const value = match[0];
    const start = match.index;
    const end = start + value.length;

    // Les motifs sont appliqués du plus spécifique au plus général : une
    // occurrence déjà couverte — le domaine d'une adresse e-mail, par exemple —
    // n'est jamais détectée une seconde fois.
    if (accept(value) && !overlaps(detections, start, end)) {
      detections.push({ start, end, kind, value });
    }

    match = pattern.exec(text);
  }
}

/**
 * Occurrences triées par position. L'ordre d'application compte : e-mails,
 * puis adresses IP, puis noms de domaine.
 */
export function detectSensitiveValues(text: string): Detection[] {
  const detections: Detection[] = [];

  collect(text, EMAIL, "USER", detections);
  collect(text, IPV4, "HOST", detections, isIpv4);
  collect(text, IPV6, "HOST", detections);
  collect(text, FQDN, "DOMAIN", detections);

  return detections.sort((left, right) => left.start - right.start);
}

/**
 * Remplace chaque occurrence détectée par la valeur fournie par `resolve`.
 * Le remplacement se fait de la fin vers le début afin que les positions
 * relevées restent valides.
 */
export async function replaceDetections(
  text: string,
  detections: readonly Detection[],
  resolve: (detection: Detection) => Promise<string>,
): Promise<string> {
  let result = text;

  for (const detection of [...detections].reverse()) {
    const alias = await resolve(detection);
    result =
      result.slice(0, detection.start) + alias + result.slice(detection.end);
  }

  return result;
}
