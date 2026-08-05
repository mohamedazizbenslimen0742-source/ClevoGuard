"use server";

import { revalidatePath } from "next/cache";

import { isAppError } from "@/server/errors";
import type { ReportSnapshot } from "@/server/reports/snapshot";
import {
  generateReport,
  previewReport,
  regenerateReport,
} from "@/server/services/report.service";
import {
  generateReportSchema,
  reportIdSchema,
} from "@/server/validation/report.schema";

/**
 * Actions de la page Rapports.
 *
 * Le client ne transmet qu'un type de rapport et un périmètre. Le contenu est
 * relu côté serveur, dans les limites de l'organisation de la session : un
 * navigateur ne peut pas faire entrer dans un rapport une donnée qu'il n'a pas
 * le droit de consulter.
 */

export interface PreviewResult {
  error?: string;
  ok: boolean;
  snapshot?: ReportSnapshot;
}

export interface GenerateResult {
  error?: string;
  fileName?: string;
  ok: boolean;
  pageCount?: number;
  reportId?: string;
}

/** Message présentable ; une erreur inattendue reste une erreur. */
function readError(error: unknown): string {
  if (isAppError(error)) return error.message;

  throw error;
}

export async function previewReportAction(
  payload: unknown,
): Promise<PreviewResult> {
  const parsed = generateReportSchema.safeParse(payload);

  if (!parsed.success) {
    return { ok: false, error: "Paramètres de rapport invalides." };
  }

  try {
    return {
      ok: true,
      snapshot: await previewReport(parsed.data.kind, parsed.data.scope),
    };
  } catch (error) {
    return { ok: false, error: readError(error) };
  }
}

export async function generateReportAction(
  payload: unknown,
): Promise<GenerateResult> {
  const parsed = generateReportSchema.safeParse(payload);

  if (!parsed.success) {
    return { ok: false, error: "Paramètres de rapport invalides." };
  }

  try {
    const result = await generateReport(parsed.data.kind, parsed.data.scope);

    revalidatePath("/rapports");

    return {
      fileName: result.fileName,
      ok: true,
      pageCount: result.pageCount,
      reportId: result.id,
    };
  } catch (error) {
    return { ok: false, error: readError(error) };
  }
}

/**
 * Régénère un rapport existant.
 *
 * Le rapport d'origine reste intact et téléchargeable : la régénération ajoute
 * une entrée à l'historique plutôt que d'en réécrire une.
 */
export async function regenerateReportAction(
  reportId: unknown,
): Promise<GenerateResult> {
  const parsed = reportIdSchema.safeParse(reportId);

  if (!parsed.success) {
    return { ok: false, error: "Identifiant de rapport invalide." };
  }

  try {
    const result = await regenerateReport(parsed.data);

    revalidatePath("/rapports");

    return {
      fileName: result.fileName,
      ok: true,
      pageCount: result.pageCount,
      reportId: result.id,
    };
  } catch (error) {
    return { ok: false, error: readError(error) };
  }
}
