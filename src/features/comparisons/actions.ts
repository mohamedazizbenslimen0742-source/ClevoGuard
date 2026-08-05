"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { isAppError } from "@/server/errors";
import {
  computeComparison,
  type ComparisonView,
} from "@/server/services/comparison.service";

/**
 * Déclenche le calcul d'une comparaison.
 *
 * Les deux scans sont revalidés côté serveur, où sont également appliquées les
 * règles de compatibilité : appartenance au même actif, scans terminés, ordre
 * chronologique. Le navigateur ne peut pas les contourner.
 */
const payloadSchema = z.object({
  baselineScanId: z.string().min(1).max(64),
  validationScanId: z.string().min(1).max(64),
});

export interface CompareResult {
  comparison?: ComparisonView;
  error?: string;
  ok: boolean;
}

export async function compareScansAction(
  baselineScanId: string,
  validationScanId: string,
): Promise<CompareResult> {
  const parsed = payloadSchema.safeParse({ baselineScanId, validationScanId });

  if (!parsed.success) {
    return { ok: false, error: "Sélection de scans invalide." };
  }

  try {
    const comparison = await computeComparison(parsed.data);

    revalidatePath("/comparaisons");

    return { comparison, ok: true };
  } catch (error) {
    if (isAppError(error)) return { ok: false, error: error.message };

    throw error;
  }
}
