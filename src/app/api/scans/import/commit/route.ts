import { NextResponse } from "next/server";

import { isAppError } from "@/server/errors";
import { commitImport } from "@/server/services/scan-import.service";
import { scanImportCommitSchema } from "@/server/validation/scan-import.schema";

/**
 * Confirmation d'un import préalablement analysé.
 *
 * Le jeton ne désigne qu'un brouillon en mémoire, lié à son auteur : il ne
 * porte aucune donnée et ne peut pas être rejoué par un autre compte.
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const payload: unknown = await request.json();
    const parsed = scanImportCommitSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Référence d’import invalide." },
        { status: 422 },
      );
    }

    return NextResponse.json(await commitImport(parsed.data.token));
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    console.error("Échec inattendu de la confirmation d'un import OpenVAS.");

    return NextResponse.json(
      { error: "L’enregistrement du rapport a échoué de manière inattendue." },
      { status: 500 },
    );
  }
}
