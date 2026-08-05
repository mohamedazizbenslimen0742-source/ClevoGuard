import type { Severity } from "@/generated/prisma/enums";

/**
 * Charte typographique et chromatique des rapports.
 *
 * La famille retenue est Helvetica, l'une des quatorze polices standard du
 * format PDF. Ce choix est délibéré : elle est encodée en WinAnsi, ce qui
 * couvre l'intégralité des caractères accentués du français, et elle n'exige
 * l'ajout d'aucun fichier binaire au dépôt. Substituer une police de marque
 * consiste à changer les seules constantes ci-dessous, la mise en page n'en
 * dépendant pas.
 */

export const fonts = {
  body: "Helvetica",
  bold: "Helvetica-Bold",
  oblique: "Helvetica-Oblique",
} as const;

export const palette = {
  /** Bleu nuit de la marque, réservé à la page de garde et aux bandeaux. */
  brand: "#071a33",
  accent: "#0e7490",
  ink: "#0f172a",
  body: "#1e293b",
  muted: "#64748b",
  hairline: "#cbd5e1",
  surface: "#f1f5f9",
  surfaceStrong: "#e2e8f0",
  paper: "#ffffff",
  warningBorder: "#f59e0b",
  warningSurface: "#fffbeb",
  warningInk: "#92400e",
  aiBorder: "#7c3aed",
  aiSurface: "#f5f3ff",
  aiInk: "#5b21b6",
} as const;

/** Couleurs de sévérité, alignées sur celles de l'interface. */
export const severityColors: Record<Severity, string> = {
  CRITICAL: "#b91c1c",
  HIGH: "#c2410c",
  MEDIUM: "#a16207",
  LOW: "#0369a1",
  INFO: "#475569",
};

/**
 * Échelle typographique.
 *
 * Les tailles progressent par pas nets plutôt que continus : un lecteur doit
 * distinguer sans effort un titre de niveau 1 d'un titre de niveau 2, ce qu'un
 * écart d'un point ne permet pas.
 */
export const typography = {
  coverTitle: 26,
  coverSubtitle: 12,
  heading1: 15,
  heading2: 11.5,
  body: 9.5,
  small: 8.5,
  tiny: 7.5,
  metricValue: 16,
} as const;

export const spacing = {
  page: 42,
  /** Réserve basse : le pied de page ne doit jamais chevaucher le contenu. */
  footer: 34,
  section: 16,
  block: 9,
  tight: 4,
} as const;

export const layout = {
  lineHeight: 1.45,
  radius: 3,
} as const;
