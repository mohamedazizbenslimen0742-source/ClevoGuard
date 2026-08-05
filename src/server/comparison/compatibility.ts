import type { ScanStatus } from "@/generated/prisma/enums";
import { validationFailed } from "@/server/errors";

/**
 * Règles de compatibilité entre deux scans.
 *
 * Une comparaison n'a de sens qu'entre deux observations du même périmètre.
 * Refuser explicitement les paires incohérentes vaut mieux que de produire un
 * résultat trompeur : un rapprochement entre deux actifs différents
 * signalerait « tout corrigé, tout nouveau », ce qu'un analyste pourrait
 * interpréter de travers.
 */

export interface ComparableScan {
  assetId: string;
  id: string;
  occurrenceCount: number;
  scannedAt: Date | null;
  status: ScanStatus;
}

export function assertComparable(
  baseline: ComparableScan,
  validation: ComparableScan,
): void {
  if (baseline.id === validation.id) {
    throw validationFailed(
      "Un scan ne peut pas être comparé à lui-même : sélectionnez deux scans distincts.",
    );
  }

  if (baseline.assetId !== validation.assetId) {
    throw validationFailed(
      "Les deux scans portent sur des actifs différents. La comparaison n’est possible qu’au sein d’un même actif.",
    );
  }

  for (const scan of [baseline, validation]) {
    if (scan.status !== "COMPLETED") {
      throw validationFailed(
        "Seuls des scans terminés peuvent être comparés : un scan interrompu ne reflète pas l’état complet de l’actif.",
      );
    }

    if (scan.occurrenceCount === 0) {
      throw validationFailed(
        "L’un des scans ne contient aucun constat exploitable : la comparaison serait sans objet.",
      );
    }
  }

  // Comparer un scan récent à un scan plus ancien inverserait le sens des
  // résultats : ce qui a été corrigé apparaîtrait comme nouveau.
  if (
    baseline.scannedAt !== null &&
    validation.scannedAt !== null &&
    baseline.scannedAt.getTime() > validation.scannedAt.getTime()
  ) {
    throw validationFailed(
      "Le scan initial est postérieur au scan de validation : intervertissez les deux sélections.",
    );
  }
}
