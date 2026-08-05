import { z } from "zod";

/**
 * Validation des identifiants saisis.
 *
 * Les contraintes restent délibérément larges : c'est un formulaire de
 * connexion, pas de création de compte. Imposer ici une politique de mot de
 * passe reviendrait à divulguer celle appliquée aux comptes existants.
 */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "L’adresse e-mail est requise.")
    .max(320, "L’adresse e-mail est trop longue.")
    .toLowerCase()
    .pipe(z.email("Le format de l’adresse e-mail est invalide.")),
  password: z
    .string()
    .min(1, "Le mot de passe est requis.")
    .max(512, "Le mot de passe est trop long."),
});

export type LoginInput = z.infer<typeof loginSchema>;
