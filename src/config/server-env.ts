import "server-only";

import { z } from "zod";

/**
 * Variables d'environnement strictement serveur. Ce module ne doit jamais être
 * importé depuis un composant client : `server-only` transforme toute tentative
 * en erreur de compilation.
 */
const serverEnvironmentSchema = z.object({
  ANONYMIZATION_SECRET: z
    .string()
    .min(32, "doit contenir au moins 32 caractères"),
  DATABASE_URL: z.string().min(1, "est requise"),
  /**
   * Configuration du fournisseur de modèle. Toutes ces valeurs sont
   * facultatives : sans elles, ClevoGuard fonctionne avec le fournisseur de
   * démonstration. La clé n'est lue qu'ici, côté serveur, et n'est jamais
   * renvoyée par une API.
   */
  LLM_API_KEY: z.string().optional(),
  LLM_BASE_URL: z.string().optional(),
  LLM_MODEL: z.string().optional(),
  LLM_PROVIDER: z.enum(["mock", "ollama", "openai-compatible"]).default("mock"),
  OLLAMA_BASE_URL: z.string().default("http://127.0.0.1:11434"),
  OLLAMA_MODEL: z.string().default("qwen2.5:7b-instruct"),
  /** Plafond de téléversement d'un rapport OpenVAS, en octets. */
  OPENVAS_MAX_UPLOAD_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(50 * 1024 * 1024),
  SESSION_SECRET: z.string().min(32, "doit contenir au moins 32 caractères"),
});

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;

export function validateServerEnv(
  input: Record<string, unknown>,
): ServerEnvironment {
  const result = serverEnvironmentSchema.safeParse(input);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");

    throw new Error(
      `Configuration serveur invalide : ${details}. Copier .env.example vers .env.local puis renseigner les valeurs manquantes.`,
    );
  }

  return result.data;
}

let cached: ServerEnvironment | undefined;

/**
 * Résolution paresseuse : la validation ne se déclenche qu'au premier accès
 * réel, ce qui évite de faire échouer des outils qui importent le module sans
 * disposer des secrets.
 */
export function getServerEnv(): ServerEnvironment {
  cached ??= validateServerEnv({
    ANONYMIZATION_SECRET: process.env.ANONYMIZATION_SECRET,
    DATABASE_URL: process.env.DATABASE_URL,
    LLM_API_KEY: process.env.LLM_API_KEY,
    LLM_BASE_URL: process.env.LLM_BASE_URL,
    LLM_MODEL: process.env.LLM_MODEL,
    LLM_PROVIDER: process.env.LLM_PROVIDER,
    OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL,
    OLLAMA_MODEL: process.env.OLLAMA_MODEL,
    OPENVAS_MAX_UPLOAD_BYTES: process.env.OPENVAS_MAX_UPLOAD_BYTES,
    SESSION_SECRET: process.env.SESSION_SECRET,
  });

  return cached;
}
