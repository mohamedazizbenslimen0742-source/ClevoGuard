import { validationFailed, type AppError } from "@/server/errors";

/**
 * Garde-fous appliqués à l'analyse d'un rapport non fiable.
 *
 * Ils protègent contre trois familles d'abus qu'un fichier hostile peut
 * déclencher sans être malformé :
 *   - l'épuisement mémoire par volume (octets, nombre d'éléments) ;
 *   - l'épuisement de pile par imbrication profonde ;
 *   - l'expansion d'entités (« billion laughs »), neutralisée en amont par le
 *     refus pur et simple de toute déclaration DOCTYPE.
 */
export const PARSE_LIMITS = {
  /** Profondeur d'imbrication maximale acceptée. */
  maxDepth: 100,
  /** Nombre total de balises ouvrantes acceptées. */
  maxElements: 2_000_000,
  /** Nombre de résultats retenus dans un même rapport. */
  maxResults: 100_000,
  /** Longueur maximale d'un champ texte conservé, en caractères. */
  maxFieldLength: 20_000,
} as const;

export type ParseLimits = typeof PARSE_LIMITS;

/**
 * Budget consommé pendant l'analyse. Chaque dépassement interrompt le flux
 * immédiatement : rien n'est accumulé au-delà de la limite.
 */
export class ParseBudget {
  private depth = 0;
  private elements = 0;

  constructor(private readonly limits: ParseLimits = PARSE_LIMITS) {}

  enter(): void {
    this.depth += 1;
    this.elements += 1;

    if (this.depth > this.limits.maxDepth) {
      throw tooComplex(
        "La structure du fichier est trop profondément imbriquée.",
      );
    }

    if (this.elements > this.limits.maxElements) {
      throw tooComplex("Le fichier contient un nombre d'éléments excessif.");
    }
  }

  leave(): void {
    this.depth = Math.max(0, this.depth - 1);
  }
}

export function tooComplex(message: string): AppError {
  return validationFailed(message);
}

/**
 * Une déclaration DOCTYPE est refusée sans exception.
 *
 * C'est la protection décisive contre les entités externes (XXE) et contre
 * l'expansion récursive d'entités : aucun rapport OpenVAS légitime n'en
 * contient, il n'y a donc rien à perdre à les rejeter toutes.
 */
export function rejectDoctype(): AppError {
  return validationFailed(
    "Le fichier contient une déclaration DOCTYPE, refusée pour des raisons de sécurité.",
  );
}

/** Tronque un champ texte sans jamais lever d'exception. */
export function clampField(
  value: string,
  max: number = PARSE_LIMITS.maxFieldLength,
): string {
  return value.length <= max ? value : `${value.slice(0, max)}…`;
}
