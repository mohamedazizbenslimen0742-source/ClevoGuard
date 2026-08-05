import { z } from "zod";

/**
 * Validation des mutations de remédiation.
 *
 * Chaque champ provient du navigateur : les contraintes sont donc appliquées
 * ici, indépendamment de ce que le formulaire autorise. Le responsable, lui,
 * est vérifié par le service — appartenance à l'organisation comprise.
 */

const identifier = z.string().min(1).max(64);

const priority = z.enum(["urgent", "high", "normal", "low"]);

/** Date au format `AAAA-MM-JJ`, ou absence d'échéance. */
const dueDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "La date d’échéance est invalide.")
  .nullable();

export const remediationStatusSchema = z.object({
  status: z.enum([
    "new",
    "analysis",
    "to_fix",
    "in_progress",
    "fixed",
    "accepted",
    "false_positive",
  ]),
  taskId: identifier,
});

export const createTaskSchema = z.object({
  dueDate,
  findingId: identifier,
  ownerId: identifier.nullable(),
  priority,
});

export const assignOwnerSchema = z.object({
  ownerId: identifier.nullable(),
  taskId: identifier,
});

export const updateTaskDetailsSchema = z.object({
  dueDate,
  notes: z.string().max(4000).nullable(),
  priority,
  taskId: identifier,
});

export const addCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Le commentaire ne peut pas être vide.")
    .max(2000, "Le commentaire est trop long."),
  taskId: identifier,
});
