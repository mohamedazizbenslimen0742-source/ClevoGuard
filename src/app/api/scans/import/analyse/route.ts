import { NextResponse } from "next/server";

import { isAppError } from "@/server/errors";
import { analyseUpload } from "@/server/services/scan-import.service";

/**
 * Analyse d'un rapport OpenVAS téléversé.
 *
 * Un Route Handler est retenu plutôt qu'une Server Action : il donne accès au
 * corps de la requête sous forme de flux, ce qui permet d'interrompre la
 * lecture dès le dépassement du plafond de taille. Une Server Action met le
 * corps en mémoire tampon avant l'exécution du code, rendant ce contrôle
 * inopérant.
 *
 * Aucune insertion n'a lieu ici : la réponse est un aperçu, confirmé ensuite
 * par l'appel à `/api/scans/import/commit`.
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Aucun fichier n’a été transmis." },
        { status: 422 },
      );
    }

    const rawContext = form.get("context");

    if (typeof rawContext !== "string") {
      return NextResponse.json(
        { error: "Le contexte du scan est manquant." },
        { status: 422 },
      );
    }

    let context: unknown;

    try {
      context = JSON.parse(rawContext);
    } catch {
      return NextResponse.json(
        { error: "Le contexte du scan est illisible." },
        { status: 422 },
      );
    }

    const analysis = await analyseUpload({
      contentType: file.type,
      context,
      fileName: file.name,
      stream: file.stream() as unknown as AsyncIterable<Uint8Array>,
    });

    return NextResponse.json(analysis);
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * Les messages renvoyés proviennent exclusivement de la couche applicative :
 * ni trace d'exécution, ni extrait du fichier analysé ne franchissent cette
 * frontière.
 */
function toErrorResponse(error: unknown): NextResponse {
  if (isAppError(error)) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  }

  console.error("Échec inattendu de l'analyse d'un rapport OpenVAS.");

  return NextResponse.json(
    { error: "L’analyse du rapport a échoué de manière inattendue." },
    { status: 500 },
  );
}
