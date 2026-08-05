import { validationFailed } from "@/server/errors";

/**
 * Contrôles appliqués au téléversement, avant toute analyse du contenu.
 *
 * Ces fonctions sont volontairement dépourvues de dépendance serveur : elles
 * constituent la première barrière et doivent pouvoir être vérifiées sans base
 * de données.
 */

const ACCEPTED_EXTENSIONS = [".xml"];

/**
 * Le type MIME déclaré par le navigateur n'est qu'un indice — il est trivial à
 * falsifier. Il est néanmoins vérifié pour écarter les erreurs manifestes ;
 * c'est l'analyse du contenu qui fait ensuite autorité. La valeur vide est
 * tolérée car certains navigateurs ne renseignent pas le type d'un `.xml`.
 */
const ACCEPTED_MIME_TYPES = [
  "text/xml",
  "application/xml",
  "application/octet-stream",
  "",
];

export function assertAcceptableUpload(
  fileName: string,
  contentType: string,
): void {
  const lower = fileName.toLowerCase();

  if (!ACCEPTED_EXTENSIONS.some((extension) => lower.endsWith(extension))) {
    throw validationFailed(
      "Seuls les rapports OpenVAS au format XML sont acceptés.",
    );
  }

  const mime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";

  if (!ACCEPTED_MIME_TYPES.includes(mime)) {
    throw validationFailed(
      "Le type de fichier déclaré ne correspond pas à un document XML.",
    );
  }
}

/**
 * Enveloppe le flux entrant d'un compteur d'octets. Le dépassement interrompt
 * la lecture : le fichier n'est jamais intégralement chargé en mémoire avant
 * d'être refusé, ce qui distingue ce contrôle d'une simple vérification de
 * `Content-Length`, en-tête que le client maîtrise.
 */
export async function* limitedStream(
  source: AsyncIterable<Uint8Array>,
  maxBytes: number,
): AsyncGenerator<Uint8Array> {
  let total = 0;

  for await (const chunk of source) {
    total += chunk.byteLength;

    if (total > maxBytes) {
      throw validationFailed(
        `Le fichier dépasse la taille maximale autorisée (${Math.floor(maxBytes / (1024 * 1024))} Mo).`,
      );
    }

    yield chunk;
  }
}
