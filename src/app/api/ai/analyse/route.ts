import { NextResponse } from "next/server";

import { isAppError } from "@/server/errors";
import { generateAnalysis } from "@/server/services/ai-analysis.service";
import { aiAnalysisRequestSchema } from "@/server/validation/ai-analysis.schema";

/**
 * Déclenchement d'une action d'analyse prédéfinie.
 *
 * L'API n'accepte qu'une action figurant dans l'énumération et un identifiant
 * de constat : aucun texte libre n'est transmis par le client. ClevoGuard
 * n'expose donc pas de dialogue ouvert avec le modèle, conformément à la
 * consigne de la Phase 5.
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const payload: unknown = await request.json();
    const parsed = aiAnalysisRequestSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Requête d’analyse invalide." },
        { status: 422 },
      );
    }

    return NextResponse.json(await generateAnalysis(parsed.data));
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    // Aucune trace d'exécution n'est renvoyée : elle pourrait contenir un écho
    // de la charge transmise au modèle.
    console.error("Échec inattendu d'une analyse assistée par IA.");

    return NextResponse.json(
      { error: "L’analyse a échoué de manière inattendue." },
      { status: 500 },
    );
  }
}
