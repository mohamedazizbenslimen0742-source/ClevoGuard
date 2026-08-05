import type { Severity } from "@/generated/prisma/enums";
import { formatDateFr } from "@/lib/format";
import type {
  DefinitionEntry,
  ReportKind,
  ReportSection,
} from "@/server/reports/snapshot";

/**
 * Données d'entrée des constructeurs de rapport.
 *
 * Ces types ne comportent **aucun identifiant technique** : ni `cuid`, ni clé
 * primaire, ni identifiant d'organisation. Le service traduit les lignes Prisma
 * en libellés avant d'appeler un constructeur, si bien que la couche qui
 * fabrique le document est structurellement incapable de divulguer un
 * identifiant interne — elle n'en reçoit jamais.
 *
 * C'est une garantie de conception, pas un filtrage de dernière minute.
 */

export interface ScanMetadata {
  endedAt: Date | null;
  importedBy: string;
  name: string;
  startedAt: Date | null;
  type: string;
}

export interface ReportContext {
  anonymised: boolean;
  /** Nom de l'actif, ou son alias en mode anonymisé. */
  assetLabel: string | null;
  authorLabel: string;
  generatedAt: Date;
  organizationName: string;
  scanMetadata: ScanMetadata | null;
  scopeLabel: string;
}

/** Contenu repris d'une analyse assistée par IA, déjà rattaché à un constat. */
export interface ReportAiContent {
  humanValidated: boolean;
  paragraphs: string[];
  provider: string;
  title: string;
}

export interface ReportFinding {
  aiContent: ReportAiContent | null;
  /** Nom ou alias de l'actif porteur, jamais son identifiant. */
  assetLabel: string;
  businessImpact: string | null;
  cves: string[];
  cvss: number | null;
  description: string;
  evidence: string | null;
  port: string;
  protocol: string;
  qod: number | null;
  service: string | null;
  severity: Severity;
  solution: string | null;
  statusLabel: string;
  title: string;
}

export interface ReportTask {
  assetLabel: string;
  commentCount: number;
  dueDate: Date | null;
  findingTitle: string;
  lastChangeAt: Date | null;
  ownerLabel: string | null;
  priorityLabel: string;
  severity: Severity;
  statusLabel: string;
  title: string;
}

export interface ReportComparisonItem {
  assetLabel: string;
  cvssAfter: number | null;
  cvssBefore: number | null;
  outcomeLabel: string;
  severity: Severity;
  shiftLabel: string;
  title: string;
}

export interface ReportComparison {
  baselineDate: string;
  baselineName: string;
  fixedCount: number;
  items: ReportComparisonItem[];
  newCount: number;
  persistentCount: number;
  remediationRate: number;
  riskScoreAfter: number;
  riskScoreBefore: number;
  validationDate: string;
  validationName: string;
}

/** Date d'un scan, qui peut n'avoir jamais abouti. */
export function optionalDate(value: Date | null): string {
  return value === null ? "—" : formatDateFr(value);
}

/** Un CVSS absent doit se lire comme tel, et non comme un zéro. */
export function optionalScore(value: number | null): string {
  return value === null ? "—" : value.toFixed(1);
}

export function optionalText(value: string | null): string {
  return value === null || value.trim().length === 0 ? "—" : value;
}

/**
 * Entrées d'identification communes aux quatre rapports.
 *
 * Les métadonnées de scan ne sont ajoutées que si un scan délimite le
 * périmètre : un rapport de remédiation transverse n'en a pas, et afficher
 * « Scan : — » n'apprendrait rien au lecteur.
 */
export function identificationEntries(
  context: ReportContext,
): DefinitionEntry[] {
  const entries: DefinitionEntry[] = [
    { term: "Organisation", value: context.organizationName },
    { term: "Périmètre", value: context.scopeLabel },
  ];

  if (context.assetLabel !== null) {
    entries.push({ term: "Actif", value: context.assetLabel });
  }

  entries.push(
    { term: "Auteur", value: context.authorLabel },
    { term: "Date de génération", value: formatDateFr(context.generatedAt) },
    {
      term: "Confidentialité",
      value: context.anonymised
        ? "Anonymisé — alias uniquement"
        : "Interne — noms d’actifs visibles",
    },
  );

  if (context.scanMetadata !== null) {
    entries.push(
      { term: "Scan", value: context.scanMetadata.name },
      { term: "Type de scan", value: context.scanMetadata.type },
      {
        term: "Période analysée",
        value: `${optionalDate(context.scanMetadata.startedAt)} → ${optionalDate(
          context.scanMetadata.endedAt,
        )}`,
      },
      { term: "Importé par", value: context.scanMetadata.importedBy },
    );
  }

  return entries;
}

/** Bloc d'identification placé en ouverture de chaque rapport. */
export function identificationSection(context: ReportContext): ReportSection {
  return { kind: "definitions", items: identificationEntries(context) };
}

export const kindSubtitles: Record<ReportKind, string> = {
  EXECUTIVE: "Synthèse décisionnelle du niveau d’exposition",
  TECHNICAL: "Détail des constats et des actions correctives",
  REMEDIATION: "Suivi des actions de correction engagées",
  COMPARISON: "Écart mesuré entre un scan initial et un scan de validation",
};
