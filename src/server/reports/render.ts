import { inflateSync } from "node:zlib";

import { renderToBuffer } from "@react-pdf/renderer";

import { reportDocument } from "@/server/reports/document";
import type { ReportSnapshot } from "@/server/reports/snapshot";

/**
 * Production du fichier PDF à partir d'un instantané de rapport.
 *
 * Le rendu est synchrone du point de vue de l'appelant : il n'y a ni file
 * d'attente, ni tâche de fond. Un rapport de quelques dizaines de pages se
 * compose en quelques centaines de millisecondes, ce qui ne justifierait pas
 * l'infrastructure d'un traitement différé.
 */
export async function renderReportPdf(
  snapshot: ReportSnapshot,
): Promise<Buffer> {
  return renderToBuffer(reportDocument(snapshot));
}

/**
 * Copie du document dans un `Uint8Array` simple.
 *
 * Un `Buffer` de Node peut reposer sur un tampon partagé ; l'écriture d'une
 * colonne binaire n'admet qu'un tableau adossé à un `ArrayBuffer` ordinaire. La
 * conversion a lieu une seule fois, à la frontière du stockage.
 */
export function toStorableBytes(pdf: Buffer): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(pdf.byteLength));
  bytes.set(pdf);

  return bytes;
}

/**
 * Nombre de pages d'un document produit.
 *
 * Le compte est lu dans la structure du fichier plutôt que déduit du nombre de
 * sections : c'est la seule mesure qui reflète la pagination réelle, laquelle
 * dépend de la longueur des textes.
 */
export function pdfPageCount(pdf: Buffer): number {
  const matches = pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g);

  return matches === null ? 0 : matches.length;
}

/**
 * Plage 0x80–0x9F de l'encodage WinAnsi.
 *
 * C'est le seul endroit où WinAnsi s'écarte de Latin-1, et il porte justement
 * les signes de la typographie française soignée : apostrophe courbe, tiret
 * cadratin, guillemets, ligature « œ ». Décoder ces octets comme du Latin-1
 * donnerait des caractères de contrôle invisibles et laisserait croire, à tort,
 * que le document les a perdus.
 */
const winAnsiHighRange: Record<number, string> = {
  0x80: "€",
  0x82: "‚",
  0x83: "ƒ",
  0x84: "„",
  0x85: "…",
  0x86: "†",
  0x87: "‡",
  0x88: "ˆ",
  0x89: "‰",
  0x8a: "Š",
  0x8b: "‹",
  0x8c: "Œ",
  0x8e: "Ž",
  0x91: "‘",
  0x92: "’",
  0x93: "“",
  0x94: "”",
  0x95: "•",
  0x96: "–",
  0x97: "—",
  0x98: "˜",
  0x99: "™",
  0x9a: "š",
  0x9b: "›",
  0x9c: "œ",
  0x9e: "ž",
  0x9f: "Ÿ",
};

function fromWinAnsi(code: number): string {
  // Les positions 0x81, 0x8D, 0x8F, 0x90 et 0x9D ne sont pas définies : une
  // table indexée par code évite le décalage silencieux qu'introduirait une
  // chaîne positionnelle.
  if (code >= 0x80 && code <= 0x9f) return winAnsiHighRange[code] ?? "";

  return String.fromCharCode(code);
}

/**
 * Décode une chaîne littérale PDF.
 *
 * Les caractères non ASCII sont écrits en octal sur un octet.
 */
function decodeLiteral(literal: string): string {
  return literal.replace(
    /\\([0-7]{1,3})|\\(.)/g,
    (_, octal: string | undefined, escaped: string | undefined) => {
      if (octal !== undefined) {
        return fromWinAnsi(Number.parseInt(octal, 8));
      }

      return escaped ?? "";
    },
  );
}

/** Décode une chaîne hexadécimale PDF, un octet par paire de chiffres. */
function decodeHex(hex: string): string {
  const even = hex.length % 2 === 0 ? hex : `${hex}0`;
  const pairs = even.match(/.{2}/g) ?? [];

  return pairs.map((pair) => fromWinAnsi(Number.parseInt(pair, 16))).join("");
}

/** Concatène les fragments d'un opérateur `TJ`, en ignorant le crénage. */
function decodeShowArray(body: string): string {
  const parts: string[] = [];

  for (const token of body.matchAll(
    /<([0-9a-fA-F]*)>|\(((?:\\.|[^\\()])*)\)/g,
  )) {
    const [, hex, literal] = token;

    if (hex !== undefined) parts.push(decodeHex(hex));
    else if (literal !== undefined) parts.push(decodeLiteral(literal));
  }

  return parts.join("");
}

/**
 * Texte lisible d'un PDF, pour vérification automatisée.
 *
 * L'extraction se limite aux opérateurs d'affichage de texte des flux de
 * contenu. Elle suffit à vérifier qu'une chaîne figure — ou ne figure pas —
 * dans le document, sans introduire une dépendance d'analyse de PDF complète.
 * Elle n'a pas vocation à reconstituer une mise en page.
 *
 * Le moteur écrit chaque ligne comme un tableau `TJ` de chaînes hexadécimales
 * entrecoupées de valeurs de crénage. Les lignes successives sont réunies par
 * une espace, ce qui restitue les coupures de mots opérées à la composition.
 */
export function extractPdfText(pdf: Buffer): string {
  const runs: string[] = [];
  const raw = pdf.toString("latin1");

  // Les flux de contenu sont compressés : ils sont décompressés un par un, et
  // ceux qui ne le sont pas (ou qui échouent) sont simplement ignorés.
  const streamPattern = /stream\r?\n([\s\S]*?)\r?\nendstream/g;

  for (const match of raw.matchAll(streamPattern)) {
    const payload = match[1];

    if (payload === undefined) continue;

    let content: string;

    try {
      content = inflateSync(Buffer.from(payload, "latin1")).toString("latin1");
    } catch {
      continue;
    }

    for (const shown of content.matchAll(
      /\[([\s\S]*?)\]\s*TJ|<([0-9a-fA-F]*)>\s*Tj|\(((?:\\.|[^\\()])*)\)\s*Tj/g,
    )) {
      const [, array, hex, literal] = shown;

      if (array !== undefined) runs.push(decodeShowArray(array));
      else if (hex !== undefined) runs.push(decodeHex(hex));
      else if (literal !== undefined) runs.push(decodeLiteral(literal));
    }
  }

  return runs.join(" ").replace(/\s+/g, " ").trim();
}
