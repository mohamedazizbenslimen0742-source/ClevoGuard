import { NextResponse } from "next/server";

import { isAppError } from "@/server/errors";
import { contentDisposition } from "@/server/reports/filename";
import { downloadReport } from "@/server/services/report.service";
import { reportIdSchema } from "@/server/validation/report.schema";

/**
 * Téléchargement d'un rapport déjà produit.
 *
 * Le document n'est pas recomposé à la volée : les octets renvoyés sont ceux
 * qui ont été enregistrés lors de la génération. Un rapport diffusé conserve
 * ainsi le contenu exact qu'il avait le jour de sa remise, même si les constats
 * ont évolué depuis.
 *
 * L'autorisation est revérifiée ici, côté serveur : connaître l'identifiant
 * d'un rapport ne donne aucun droit sur lui.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reportId: string }> },
): Promise<NextResponse> {
  try {
    const { reportId } = await params;
    const parsed = reportIdSchema.safeParse(reportId);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Identifiant de rapport invalide." },
        { status: 422 },
      );
    }

    const { content, fileName } = await downloadReport(parsed.data);

    // Une copie explicite en `Uint8Array` : le `Buffer` de Node peut reposer
    // sur un tampon partagé, que le type de réponse attendu n'admet pas.
    const body = new Uint8Array(content.byteLength);
    body.set(content);

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(content.byteLength),
        "Content-Disposition": contentDisposition(fileName),
        // Un rapport décrit des faiblesses exploitables : il ne doit être
        // conservé ni par un intermédiaire, ni par le cache du navigateur.
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    console.error("Échec inattendu du téléchargement d’un rapport.");

    return NextResponse.json(
      { error: "Le téléchargement a échoué de manière inattendue." },
      { status: 500 },
    );
  }
}
