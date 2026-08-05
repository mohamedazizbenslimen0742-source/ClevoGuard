import type { Severity } from "@/generated/prisma/enums";

/**
 * Modèle de document d'un rapport ClevoGuard.
 *
 * Un rapport est décrit comme une suite de sections typées, indépendamment de
 * tout moteur de rendu. Les quatre rapports partagent ce vocabulaire : un seul
 * composant sait dessiner un document, et seuls les constructeurs diffèrent.
 *
 * Ce module est volontairement pur — ni Prisma, ni requête, ni session, ni
 * `@react-pdf`. C'est ce qui permet de démontrer la structure d'un rapport sans
 * base de données et sans produire un seul octet de PDF.
 *
 * Le snapshot est également la donnée gelée persistée avec le rapport : il est
 * sérialisable en JSON, et c'est lui qui garantit qu'un rapport consulté dans
 * six mois montre ce qu'il montrait le jour de sa génération.
 */

export type ReportKind =
  "EXECUTIVE" | "TECHNICAL" | "REMEDIATION" | "COMPARISON";

/** Une ligne de tableau. Les cellules sont déjà mises en forme. */
export interface TableRow {
  cells: string[];
  /** Pastille de sévérité affichée en tête de ligne, si la ligne en porte une. */
  severity?: Severity;
}

export interface TableColumn {
  align?: "left" | "right";
  label: string;
  /** Largeur en pourcentage de la laize utile. Le total doit valoir 100. */
  width: number;
}

export interface SeveritySlice {
  count: number;
  severity: Severity;
}

/** Couple libellé/valeur d'un bandeau de métriques. */
export interface Metric {
  hint?: string;
  label: string;
  value: string;
}

export interface DefinitionEntry {
  term: string;
  value: string;
}

export type ReportSection =
  | { kind: "heading"; level: 1 | 2; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "metrics"; items: Metric[] }
  | { kind: "definitions"; items: DefinitionEntry[] }
  | { kind: "distribution"; slices: SeveritySlice[]; title: string }
  | {
      kind: "table";
      columns: TableColumn[];
      /** Affiché à la place du tableau lorsqu'il n'y a aucune ligne. */
      emptyLabel: string;
      rows: TableRow[];
      title?: string;
    }
  | {
      kind: "finding";
      details: DefinitionEntry[];
      /** Blocs longs : description, preuve, solution. */
      paragraphs: DefinitionEntry[];
      severity: Severity;
      title: string;
    }
  | {
      kind: "ai";
      /** État de relecture humaine du contenu repris du modèle. */
      humanValidated: boolean;
      paragraphs: string[];
      provider: string;
      title: string;
    }
  | { kind: "notice"; text: string; tone: "warning" | "neutral" }
  | { kind: "pageBreak" };

export interface ReportHeader {
  /** Nom de l'actif ou alias, selon le mode d'anonymisation. */
  assetLabel: string | null;
  authorLabel: string;
  generatedAtIso: string;
  kind: ReportKind;
  organizationName: string;
  scopeLabel: string;
  subtitle: string;
  title: string;
}

export interface ReportSnapshot {
  /** Vrai lorsque le document ne doit contenir que des alias. */
  anonymised: boolean;
  header: ReportHeader;
  sections: ReportSection[];
  /** Version du modèle de document, pour interpréter un snapshot ancien. */
  version: 1;
}

export const SNAPSHOT_VERSION = 1 as const;

export const severityLabels: Record<Severity, string> = {
  CRITICAL: "Critique",
  HIGH: "Élevée",
  MEDIUM: "Moyenne",
  LOW: "Faible",
  INFO: "Information",
};

/** Ordre d'affichage, du plus grave au moins grave. */
export const severityOrder: readonly Severity[] = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "INFO",
];

export const reportKindLabels: Record<ReportKind, string> = {
  EXECUTIVE: "Rapport exécutif",
  TECHNICAL: "Rapport technique de vulnérabilités",
  REMEDIATION: "Rapport de remédiation",
  COMPARISON: "Rapport initial contre validation",
};

/**
 * Mentions obligatoires, communes aux quatre rapports.
 *
 * Elles ferment le document plutôt que de l'ouvrir : un lecteur parcourt un
 * rapport pour ses constats, et une mention placée en tête serait franchie sans
 * être lue. La page de garde les annonce néanmoins.
 */
export function closingSections(hasAiContent: boolean): ReportSection[] {
  const sections: ReportSection[] = [
    { kind: "pageBreak" },
    { kind: "heading", level: 1, text: "Méthodologie" },
    {
      kind: "paragraph",
      text:
        "Les constats proviennent de rapports OpenVAS/Greenbone importés dans " +
        "ClevoGuard, puis normalisés et dédupliqués. Un constat est identifié " +
        "par une empreinte stable construite sur l'alias de l'actif, l'OID du " +
        "test NVT, le port et le protocole. Le titre est délibérément exclu de " +
        "cette empreinte : il varie d'une version de flux à l'autre.",
    },
    {
      kind: "paragraph",
      text:
        "Le score de risque d'un périmètre est la moyenne des poids de " +
        "sévérité des constats observés, sur une échelle de 100 (critique 100, " +
        "élevée 75, moyenne 50, faible 25, information 5). Cette définition est " +
        "volontairement simple et documentée : elle rend une évolution lisible " +
        "sans prétendre modéliser le risque réel, qui dépendrait d'un contexte " +
        "métier que la plateforme ne connaît pas.",
    },
    {
      kind: "paragraph",
      text:
        "Le taux de remédiation rapporte les constats corrigés au total des " +
        "constats corrigés et persistants. Les constats apparus entre deux " +
        "scans en sont exclus : ils mesurent une dérive du périmètre, et non " +
        "un échec de correction.",
    },
    { kind: "heading", level: 1, text: "Mentions" },
    {
      kind: "notice",
      tone: "warning",
      text:
        "Validation humaine requise — ce rapport est un document d'aide à la " +
        "décision. Les constats, scores et priorités qu'il présente doivent " +
        "être vérifiés par un analyste avant toute décision opérationnelle, " +
        "contractuelle ou réglementaire.",
    },
  ];

  if (hasAiContent) {
    sections.push({
      kind: "notice",
      tone: "warning",
      text:
        "Contenu généré par intelligence artificielle — les sections signalées " +
        "par la mention « Généré par IA » ont été produites par un modèle de " +
        "langage à partir des données du constat. Elles peuvent contenir des " +
        "erreurs ou des approximations et ne remplacent pas l'analyse d'un " +
        "expert.",
    });
  } else {
    sections.push({
      kind: "notice",
      tone: "neutral",
      text:
        "Aucun contenu généré par intelligence artificielle n'a été intégré à " +
        "ce rapport.",
    });
  }

  sections.push({
    kind: "notice",
    tone: "neutral",
    text:
      "Diffusion restreinte — ce document décrit des faiblesses exploitables. " +
      "Il ne doit être transmis qu'aux destinataires habilités.",
  });

  return sections;
}

/** Répartition par sévérité, dans l'ordre de gravité, classes vides comprises. */
export function distributionOf(
  severities: readonly Severity[],
): SeveritySlice[] {
  return severityOrder.map((severity) => ({
    severity,
    count: severities.filter((value) => value === severity).length,
  }));
}
