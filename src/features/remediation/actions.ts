"use server";

import { revalidatePath } from "next/cache";

import type { Priority, RemediationStatusValue } from "@/domain/types";
import { isAppError } from "@/server/errors";
import {
  addComment,
  assignOwner,
  createTaskFromFinding,
  updateRemediationTaskStatus,
  updateTaskDetails,
} from "@/server/services/remediation.service";
import {
  addCommentSchema,
  assignOwnerSchema,
  createTaskSchema,
  remediationStatusSchema,
  updateTaskDetailsSchema,
} from "@/server/validation/remediation.schema";

/**
 * Actions de remédiation.
 *
 * Chaque entrée est revalidée côté serveur : une valeur forgée par le
 * navigateur est rejetée avant d'atteindre la base. L'autorisation, elle, est
 * contrôlée par le service, qui exige la permission `remediation:write`.
 */

export interface ActionResult {
  error?: string;
  ok: boolean;
}

/** Rafraîchit les vues dont les compteurs dépendent des tâches. */
function revalidateRemediationViews(): void {
  revalidatePath("/remediation");
  revalidatePath("/vulnerabilites");
  revalidatePath("/");
}

/**
 * Exécute une mutation en convertissant une erreur applicative en message
 * affichable. Toute autre exception remonte : elle traduit un défaut, pas un
 * refus légitime.
 */
async function run(mutation: () => Promise<void>): Promise<ActionResult> {
  try {
    await mutation();
  } catch (error) {
    if (isAppError(error)) return { ok: false, error: error.message };

    throw error;
  }

  revalidateRemediationViews();

  return { ok: true };
}

export async function updateTaskStatusAction(
  taskId: string,
  status: string,
): Promise<ActionResult> {
  const parsed = remediationStatusSchema.safeParse({ status, taskId });

  if (!parsed.success) {
    return { ok: false, error: "Statut de remédiation invalide." };
  }

  return run(() =>
    updateRemediationTaskStatus(
      parsed.data.taskId,
      parsed.data.status as RemediationStatusValue,
    ),
  );
}

export interface CreateTaskPayload {
  dueDate: string | null;
  findingId: string;
  ownerId: string | null;
  priority: string;
}

export async function createTaskAction(
  payload: CreateTaskPayload,
): Promise<ActionResult> {
  const parsed = createTaskSchema.safeParse(payload);

  if (!parsed.success) {
    return { ok: false, error: "Données de création invalides." };
  }

  return run(async () => {
    await createTaskFromFinding({
      dueDate: parsed.data.dueDate,
      findingId: parsed.data.findingId,
      ownerId: parsed.data.ownerId,
      priority: parsed.data.priority as Priority,
    });
  });
}

export async function assignOwnerAction(
  taskId: string,
  ownerId: string | null,
): Promise<ActionResult> {
  const parsed = assignOwnerSchema.safeParse({ ownerId, taskId });

  if (!parsed.success) {
    return { ok: false, error: "Responsable invalide." };
  }

  return run(() => assignOwner(parsed.data.taskId, parsed.data.ownerId));
}

export interface UpdateTaskDetailsPayload {
  dueDate: string | null;
  notes: string | null;
  priority: string;
  taskId: string;
}

export async function updateTaskDetailsAction(
  payload: UpdateTaskDetailsPayload,
): Promise<ActionResult> {
  const parsed = updateTaskDetailsSchema.safeParse(payload);

  if (!parsed.success) {
    return { ok: false, error: "Données de mise à jour invalides." };
  }

  return run(() =>
    updateTaskDetails({
      dueDate: parsed.data.dueDate,
      notes: parsed.data.notes,
      priority: parsed.data.priority as Priority,
      taskId: parsed.data.taskId,
    }),
  );
}

export async function addCommentAction(
  taskId: string,
  body: string,
): Promise<ActionResult> {
  const parsed = addCommentSchema.safeParse({ body, taskId });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Commentaire invalide.",
    };
  }

  return run(() => addComment(parsed.data.taskId, parsed.data.body));
}
