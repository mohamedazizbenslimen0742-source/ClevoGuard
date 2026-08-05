import { z } from "zod";

/**
 * Validation des entrées de génération de rapport.
 *
 * Le client ne choisit jamais le contenu d'un rapport : il désigne un type et
 * un périmètre. Les données sont ensuite relues côté serveur à partir de la
 * base, dans les limites de l'organisation de la session. Un navigateur ne peut
 * donc pas faire figurer dans un rapport un constat qu'il n'a pas le droit de
 * consulter.
 */

const identifier = z.string().min(1).max(64);

export const reportKindSchema = z.enum([
  "EXECUTIVE",
  "TECHNICAL",
  "REMEDIATION",
  "COMPARISON",
]);

/**
 * Périmètre d'un rapport.
 *
 * `assetId` restreint à un actif ; `comparisonId` désigne la comparaison à
 * restituer. Les deux sont facultatifs, mais le service exige une comparaison
 * pour un rapport de validation — une règle métier, vérifiée là où elle a accès
 * à la base, et non ici.
 */
export const reportScopeSchema = z.object({
  anonymised: z.boolean(),
  assetId: identifier.nullable(),
  comparisonId: identifier.nullable(),
  includeAiContent: z.boolean(),
});

export const generateReportSchema = z.object({
  kind: reportKindSchema,
  scope: reportScopeSchema,
});

export const reportIdSchema = identifier;

export type ReportScopeInput = z.infer<typeof reportScopeSchema>;
export type GenerateReportInput = z.infer<typeof generateReportSchema>;
