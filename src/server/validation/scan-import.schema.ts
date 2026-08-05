import { z } from "zod";

/**
 * Contexte saisi par l'analyste à l'étape 2 de l'assistant.
 *
 * Ces valeurs proviennent du navigateur et sont donc revalidées côté serveur,
 * indépendamment de toute contrainte posée par le formulaire.
 */
export const scanImportContextSchema = z.object({
  assetId: z.string().min(1, "L’actif ciblé est requis.").max(64),
  notes: z.string().max(2000).optional(),
  scanDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "La date du scan est invalide."),
  scanName: z
    .string()
    .trim()
    .min(1, "Le nom du scan est requis.")
    .max(200, "Le nom du scan est trop long."),
  scanType: z.enum(["INITIAL", "VALIDATION"]),
});

export type ScanImportContext = z.infer<typeof scanImportContextSchema>;

export const scanImportCommitSchema = z.object({
  token: z.string().min(1).max(256),
});
