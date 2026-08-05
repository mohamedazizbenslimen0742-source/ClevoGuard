import "server-only";

import type {
  AssignableOwner,
  Priority,
  RemediationStatusValue,
  RemediationTask,
} from "@/domain/types";
import { formatDateFr } from "@/lib/format";
import { requirePermission } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { conflict, notFound } from "@/server/errors";
import {
  toDbPriority,
  toDbRemediationStatus,
  toUiPriority,
  toUiRemediationStatus,
} from "@/server/mappers/enums";
import { recordAuditEvent } from "@/server/services/audit.service";

const statusLabels: Record<RemediationStatusValue, string> = {
  new: "Nouveau",
  analysis: "À analyser",
  to_fix: "À corriger",
  in_progress: "En cours",
  fixed: "Corrigé",
  accepted: "Risque accepté",
  false_positive: "Faux positif",
};

export async function listRemediationTasks(): Promise<RemediationTask[]> {
  const user = await requirePermission("remediation:read");

  const tasks = await prisma.remediationTask.findMany({
    where: { organizationId: user.organizationId },
    orderBy: [{ priority: "asc" }, { dueDate: "asc" }],
    include: {
      finding: { select: { assetId: true } },
      comments: { orderBy: { createdAt: "asc" } },
      statusHistory: { orderBy: { changedAt: "asc" } },
    },
  });

  return tasks.map((task) => {
    /**
     * L'historique affiché fusionne les transitions de statut et les remarques
     * humaines, triées ensemble : c'est la chronologie qu'attend l'analyste,
     * même si les deux sont stockées séparément.
     */
    const timeline = [
      ...task.statusHistory.map((change) => ({
        at: change.changedAt,
        id: change.id,
        label:
          change.fromStatus === null
            ? `Tâche créée au statut « ${statusLabels[toUiRemediationStatus(change.toStatus)]} »`
            : `Statut « ${statusLabels[toUiRemediationStatus(change.fromStatus)]} » → « ${statusLabels[toUiRemediationStatus(change.toStatus)]} »`,
      })),
      ...task.comments.map((comment) => ({
        at: comment.createdAt,
        id: comment.id,
        label: comment.isSystem
          ? comment.body
          : `${comment.authorLabel} : ${comment.body}`,
      })),
    ].sort((left, right) => left.at.getTime() - right.at.getTime());

    return {
      assetId: task.finding.assetId,
      dueDate: task.dueDate ? formatDateFr(task.dueDate) : "Non planifiée",
      dueDateIso: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : null,
      history: timeline.map(({ at, id, label }) => ({
        date: formatDateFr(at),
        id,
        label,
      })),
      id: task.id,
      notes: task.notes ?? "",
      owner: task.ownerLabel ?? "Non assignée",
      ownerId: task.ownerId,
      priority: toUiPriority(task.priority),
      status: toUiRemediationStatus(task.status),
      title: task.title,
      vulnerabilityId: task.findingId,
    };
  });
}

/** Comptes actifs pouvant se voir assigner une tâche. */
export async function listAssignableOwners(): Promise<AssignableOwner[]> {
  const user = await requirePermission("remediation:read");

  return prisma.user.findMany({
    where: {
      organizationId: user.organizationId,
      status: "ACTIVE",
      // Un lecteur ne peut pas agir sur une tâche : lui en assigner une serait
      // trompeur.
      role: { in: ["ADMIN", "ANALYST"] },
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

/**
 * Change le statut d'une tâche de remédiation.
 *
 * La tâche, le constat associé, la trace d'historique et l'événement d'audit
 * sont écrits dans une transaction unique : l'audit ne peut pas diverger de la
 * mutation qu'il décrit.
 */
export async function updateRemediationTaskStatus(
  taskId: string,
  nextStatus: RemediationStatusValue,
): Promise<void> {
  const user = await requirePermission("remediation:write");

  const task = await prisma.remediationTask.findFirst({
    where: { id: taskId, organizationId: user.organizationId },
    select: { id: true, findingId: true, status: true, title: true },
  });

  if (!task) throw notFound("Tâche de remédiation introuvable.");

  const dbStatus = toDbRemediationStatus(nextStatus);

  if (task.status === dbStatus) return;

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.remediationTask.update({
      where: { id: task.id },
      data: {
        status: dbStatus,
        closedAt: dbStatus === "FIXED" ? now : null,
      },
    });

    // Le constat porte l'état de référence affiché dans la liste des
    // vulnérabilités : il est maintenu aligné sur la tâche.
    await tx.finding.update({
      where: { id: task.findingId },
      data: { remediationStatus: dbStatus },
    });

    // La transition est consignée dans l'historique dédié plutôt que déguisée
    // en commentaire : un audit doit pouvoir distinguer les deux.
    await tx.remediationStatusChange.create({
      data: {
        taskId: task.id,
        fromStatus: task.status,
        toStatus: dbStatus,
        changedById: user.id,
        changedAt: now,
      },
    });

    await recordAuditEvent(
      user,
      {
        category: "REMEDIATION",
        action: "remediation.status.update",
        label: `Statut « ${statusLabels[nextStatus]} » appliqué à ${task.title}`,
        targetType: "RemediationTask",
        targetId: task.id,
        metadata: {
          previousStatus: task.status,
          nextStatus: dbStatus,
        },
      },
      tx,
    );
  });
}

export interface CreateTaskInput {
  dueDate: string | null;
  findingId: string;
  ownerId: string | null;
  priority: Priority;
}

/**
 * Ouvre une tâche de remédiation à partir d'un constat.
 *
 * Un constat ne porte qu'une seule tâche : la contrainte d'unicité en base est
 * la source de vérité, et une seconde tentative est refusée explicitement
 * plutôt que de créer un doublon silencieux.
 */
export async function createTaskFromFinding({
  dueDate,
  findingId,
  ownerId,
  priority,
}: CreateTaskInput): Promise<string> {
  const user = await requirePermission("remediation:write");

  const finding = await prisma.finding.findFirst({
    where: { id: findingId, organizationId: user.organizationId },
    select: { id: true, title: true, remediationStatus: true },
  });

  if (!finding) throw notFound("Le constat demandé est introuvable.");

  const existing = await prisma.remediationTask.findUnique({
    where: { findingId },
    select: { id: true },
  });

  if (existing) {
    throw conflict("Une tâche de remédiation existe déjà pour ce constat.");
  }

  const owner = ownerId
    ? await resolveOwner(user.organizationId, ownerId)
    : null;
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const task = await tx.remediationTask.create({
      data: {
        organizationId: user.organizationId,
        findingId,
        title: `Corriger « ${finding.title} »`,
        ownerId: owner?.id ?? null,
        ownerLabel: owner?.name ?? null,
        priority: toDbPriority(priority),
        status: finding.remediationStatus,
        dueDate: dueDate ? new Date(dueDate) : null,
      },
      select: { id: true },
    });

    await tx.remediationStatusChange.create({
      data: {
        taskId: task.id,
        // Aucune transition : c'est l'état initial de la tâche.
        fromStatus: null,
        toStatus: finding.remediationStatus,
        changedById: user.id,
        changedAt: now,
      },
    });

    await recordAuditEvent(
      user,
      {
        category: "REMEDIATION",
        action: "remediation.task.create",
        label: `Tâche de remédiation ouverte pour « ${finding.title} »`,
        targetType: "RemediationTask",
        targetId: task.id,
      },
      tx,
    );

    return task.id;
  });
}

async function resolveOwner(
  organizationId: string,
  ownerId: string,
): Promise<{ id: string; name: string }> {
  const owner = await prisma.user.findFirst({
    where: { id: ownerId, organizationId, status: "ACTIVE" },
    select: { id: true, name: true },
  });

  if (!owner) throw notFound("Le responsable sélectionné est introuvable.");

  return owner;
}

async function loadTask(organizationId: string, taskId: string) {
  const task = await prisma.remediationTask.findFirst({
    where: { id: taskId, organizationId },
    select: { id: true, title: true, ownerLabel: true },
  });

  if (!task) throw notFound("Tâche de remédiation introuvable.");

  return task;
}

/** Assigne — ou retire — le responsable d'une tâche. */
export async function assignOwner(
  taskId: string,
  ownerId: string | null,
): Promise<void> {
  const user = await requirePermission("remediation:write");
  const task = await loadTask(user.organizationId, taskId);
  const owner = ownerId
    ? await resolveOwner(user.organizationId, ownerId)
    : null;

  await prisma.$transaction(async (tx) => {
    await tx.remediationTask.update({
      where: { id: task.id },
      data: { ownerId: owner?.id ?? null, ownerLabel: owner?.name ?? null },
    });

    await tx.remediationComment.create({
      data: {
        taskId: task.id,
        authorId: user.id,
        authorLabel: user.name,
        body: owner
          ? `Tâche assignée à ${owner.name}`
          : "Responsable retiré de la tâche",
        isSystem: true,
      },
    });

    await recordAuditEvent(
      user,
      {
        category: "REMEDIATION",
        action: "remediation.task.assign",
        label: `Responsable modifié sur « ${task.title} »`,
        targetType: "RemediationTask",
        targetId: task.id,
      },
      tx,
    );
  });
}

export interface UpdateTaskDetailsInput {
  dueDate: string | null;
  notes: string | null;
  priority: Priority;
  taskId: string;
}

/** Met à jour la priorité, l'échéance et les notes d'une tâche. */
export async function updateTaskDetails({
  dueDate,
  notes,
  priority,
  taskId,
}: UpdateTaskDetailsInput): Promise<void> {
  const user = await requirePermission("remediation:write");
  const task = await loadTask(user.organizationId, taskId);

  await prisma.$transaction(async (tx) => {
    await tx.remediationTask.update({
      where: { id: task.id },
      data: {
        priority: toDbPriority(priority),
        dueDate: dueDate ? new Date(dueDate) : null,
        notes,
      },
    });

    await recordAuditEvent(
      user,
      {
        category: "REMEDIATION",
        action: "remediation.task.update",
        label: `Tâche « ${task.title} » mise à jour`,
        targetType: "RemediationTask",
        targetId: task.id,
        metadata: { priority },
      },
      tx,
    );
  });
}

/** Ajoute une remarque humaine à une tâche. */
export async function addComment(taskId: string, body: string): Promise<void> {
  const user = await requirePermission("remediation:write");
  const task = await loadTask(user.organizationId, taskId);

  await prisma.$transaction(async (tx) => {
    await tx.remediationComment.create({
      data: {
        taskId: task.id,
        authorId: user.id,
        authorLabel: user.name,
        body,
        // Une remarque saisie par une personne, à distinguer des traces
        // générées par le système.
        isSystem: false,
      },
    });

    await recordAuditEvent(
      user,
      {
        category: "REMEDIATION",
        action: "remediation.comment.add",
        label: `Commentaire ajouté sur « ${task.title} »`,
        targetType: "RemediationTask",
        targetId: task.id,
      },
      tx,
    );
  });
}
