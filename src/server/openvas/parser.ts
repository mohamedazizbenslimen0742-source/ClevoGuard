import { SaxesParser, type SaxesTag } from "saxes";

import { validationFailed } from "@/server/errors";
import {
  clampField,
  PARSE_LIMITS,
  ParseBudget,
  rejectDoctype,
} from "@/server/openvas/guards";
import { WarningCollector } from "@/server/openvas/warnings";

/**
 * Analyseur de rapport OpenVAS/Greenbone.
 *
 * Le flux est traité en SAX plutôt qu'en DOM : la mémoire reste bornée quelle
 * que soit la taille du rapport, et chaque garde-fou peut interrompre la
 * lecture immédiatement. `saxes` n'effectue aucune entrée/sortie et ne résout
 * donc aucune entité externe ; toute déclaration DOCTYPE est refusée en
 * complément, ce qui neutralise XXE et l'expansion récursive d'entités.
 *
 * Aucune valeur extraite n'est réputée fiable : tous les champs sont
 * facultatifs et la normalisation intervient dans un second temps.
 */

export interface RawFinding {
  cves: string[];
  description: string | null;
  host: string | null;
  hostname: string | null;
  nvtFamily: string | null;
  nvtOid: string | null;
  port: string | null;
  qod: string | null;
  references: string[];
  resultId: string | null;
  severityScore: string | null;
  solution: string | null;
  tags: string | null;
  threat: string | null;
  title: string | null;
}

export interface ParsedReport {
  findings: RawFinding[];
  /** Vrai si la structure reconnaissable d'un rapport OpenVAS a été trouvée. */
  recognized: boolean;
  reportId: string | null;
  scanEnd: string | null;
  scanStart: string | null;
  warnings: WarningCollector;
}

function emptyFinding(): RawFinding {
  return {
    cves: [],
    description: null,
    host: null,
    hostname: null,
    nvtFamily: null,
    nvtOid: null,
    port: null,
    qod: null,
    references: [],
    resultId: null,
    severityScore: null,
    solution: null,
    tags: null,
    threat: null,
    title: null,
  };
}

function takeText(buffer: string): string | null {
  const value = buffer.trim();

  return value.length > 0 ? clampField(value) : null;
}

/**
 * Lit un attribut sans présumer du mode de `saxes` : avec la gestion des
 * espaces de noms activée, les attributs sont des objets et non des chaînes.
 */
function attribute(tag: SaxesTag, name: string): string | null {
  const value = tag.attributes[name];

  if (value === undefined) return null;

  return typeof value === "string" ? value : value.value;
}

export async function parseOpenVasReport(
  source: AsyncIterable<Uint8Array> | string,
): Promise<ParsedReport> {
  const parser = new SaxesParser({ fragment: false });
  const budget = new ParseBudget();
  const warnings = new WarningCollector();

  const findings: RawFinding[] = [];
  let reportId: string | null = null;
  let scanStart: string | null = null;
  let scanEnd: string | null = null;
  let recognized = false;

  /** Pile des noms de balises ouvertes, du plus externe au plus interne. */
  const stack: string[] = [];
  /**
   * Un tampon de texte par balise ouverte : le texte d'un parent n'est pas
   * perdu lorsqu'un enfant s'intercale, comme dans `<host>IP<hostname>…`.
   */
  const buffers: string[] = [];

  let current: RawFinding | null = null;
  let skipped = 0;
  let failure: unknown = null;

  const withinResult = (): boolean => current !== null;
  const withinNvt = (): boolean => stack.includes("nvt");

  parser.on("doctype", () => {
    failure ??= rejectDoctype();
    throw failure;
  });

  parser.on("opentag", (tag: SaxesTag) => {
    budget.enter();

    const name = tag.name.toLowerCase();
    stack.push(name);
    buffers.push("");

    switch (name) {
      case "report": {
        recognized = true;
        reportId ??= attribute(tag, "id");
        break;
      }
      case "results": {
        recognized = true;
        break;
      }
      case "result": {
        recognized = true;

        if (findings.length >= PARSE_LIMITS.maxResults) {
          skipped += 1;
          current = null;
          break;
        }

        current = emptyFinding();
        current.resultId = attribute(tag, "id");
        break;
      }
      case "nvt": {
        if (current) current.nvtOid ??= attribute(tag, "oid");
        break;
      }
      case "ref": {
        if (!current) break;

        const type = (attribute(tag, "type") ?? "").toLowerCase();
        const id = attribute(tag, "id") ?? "";

        if (id.length === 0) break;
        if (type === "cve") current.cves.push(id);
        else current.references.push(clampField(id, 500));

        break;
      }
      default:
        break;
    }
  });

  parser.on("text", (text: string) => {
    const index = buffers.length - 1;
    if (index < 0) return;

    const existing = buffers[index] ?? "";
    // Le tampon est plafonné : un unique nœud de texte gigantesque ne peut pas
    // faire exploser la mémoire.
    if (existing.length < PARSE_LIMITS.maxFieldLength) {
      buffers[index] = existing + text;
    }
  });

  parser.on("closetag", (tag: SaxesTag) => {
    budget.leave();

    const name = tag.name.toLowerCase();
    const text = takeText(buffers.pop() ?? "");
    const insideNvt = withinNvt();
    // Le parent doit être relevé avant le dépilement : après `pop`, le sommet
    // de la pile est le parent et l'indice -2 désigne le grand-parent.
    const parentName = stack[stack.length - 2] ?? null;
    stack.pop();

    if (name === "result") {
      if (current) findings.push(current);
      current = null;
      return;
    }

    if (name === "scan_start" && !withinResult()) {
      scanStart ??= text;
      return;
    }

    if (name === "scan_end" && !withinResult()) {
      scanEnd ??= text;
      return;
    }

    if (!current || text === null) return;

    switch (name) {
      case "name": {
        // `name` existe à la fois sous `result` et sous `nvt` : le titre porté
        // par le NVT ne doit pas écraser celui du résultat.
        if (insideNvt) current.title ??= text;
        else current.title = text;
        break;
      }
      case "host": {
        current.host ??= text;
        break;
      }
      case "hostname": {
        current.hostname ??= text;
        break;
      }
      case "port": {
        current.port ??= text;
        break;
      }
      case "threat": {
        current.threat ??= text;
        break;
      }
      case "severity": {
        // `<severity>` apparaît aussi sous `<severities>` du NVT ; seul le
        // score porté par le résultat fait foi.
        if (!insideNvt) current.severityScore ??= text;
        break;
      }
      case "cvss_base": {
        current.severityScore ??= text;
        break;
      }
      case "description": {
        current.description ??= text;
        break;
      }
      case "family": {
        current.nvtFamily ??= text;
        break;
      }
      case "solution": {
        current.solution ??= text;
        break;
      }
      case "value": {
        if (parentName === "qod") current.qod ??= text;
        break;
      }
      case "tags": {
        // Les métadonnées NVT sont conservées brutes ; leur découpage a lieu à
        // la normalisation.
        current.tags ??= text;
        break;
      }
      default:
        break;
    }
  });

  parser.on("error", (error: Error) => {
    failure ??= validationFailed(
      `Le fichier n'est pas un document XML valide (${error.name}).`,
    );
    throw failure;
  });

  try {
    if (typeof source === "string") {
      parser.write(source);
    } else {
      const decoder = new TextDecoder("utf-8");

      for await (const chunk of source) {
        parser.write(decoder.decode(chunk, { stream: true }));
      }

      const remainder = decoder.decode();
      if (remainder.length > 0) parser.write(remainder);
    }

    parser.close();
  } catch (error) {
    throw failure ?? error;
  }

  if (skipped > 0) warnings.add("RESULT_SKIPPED", skipped);

  return { findings, recognized, reportId, scanEnd, scanStart, warnings };
}
