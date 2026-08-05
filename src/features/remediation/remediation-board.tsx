"use client";

import {
  CalendarDays,
  CheckCircle2,
  History,
  LayoutGrid,
  List,
  MessageSquareText,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useOptimistic, useState, useTransition } from "react";

import { useToast } from "@/components/feedback/toast-provider";
import { PageHeader } from "@/components/layout/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Drawer } from "@/components/ui/drawer";
import { PriorityBadge } from "@/components/ui/priority-badge";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { Input } from "@/components/ui/input";
import type { AssignableOwner, Asset, RemediationTask } from "@/domain/types";
import {
  addCommentAction,
  assignOwnerAction,
  updateTaskDetailsAction,
  updateTaskStatusAction,
  type ActionResult,
} from "@/features/remediation/actions";
import { changeTaskStatus } from "@/features/remediation/state";
import { cn } from "@/lib/cn";
import { formatDateTimeFr } from "@/lib/format";

type RemediationStatus = RemediationTask["status"];

const statuses: Array<{ label: string; value: RemediationStatus }> = [
  { label: "Nouveau", value: "new" },
  { label: "À analyser", value: "analysis" },
  { label: "À corriger", value: "to_fix" },
  { label: "En cours", value: "in_progress" },
  { label: "Corrigé", value: "fixed" },
  { label: "Risque accepté", value: "accepted" },
  { label: "Faux positif", value: "false_positive" },
];

function findAssetName(assets: Asset[], assetId: string) {
  return assets.find(({ id }) => id === assetId)?.name ?? "Actif inconnu";
}

export function RemediationBoard({
  assets,
  canWrite,
  owners,
  tasks: initialTasks,
}: {
  assets: Asset[];
  canWrite: boolean;
  owners: AssignableOwner[];
  tasks: RemediationTask[];
}) {
  const [comment, setComment] = useState("");
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const { notify } = useToast();

  /**
   * `useOptimistic` affiche immédiatement la transition demandée, puis se
   * réaligne automatiquement sur la projection renvoyée par le serveur une fois
   * la Server Action terminée — y compris lorsqu'elle est refusée, ce qui rend
   * tout retour arrière manuel inutile.
   */
  const [tasks, applyOptimisticStatus] = useOptimistic(
    initialTasks,
    (
      current: RemediationTask[],
      update: { nextStatus: RemediationStatus; taskId: string },
    ) =>
      changeTaskStatus(
        current,
        update.taskId,
        update.nextStatus,
        formatDateTimeFr(new Date()),
      ),
  );

  const selectedTask = tasks.find(({ id }) => id === selectedId) ?? null;

  const groupedTasks = useMemo(
    () =>
      statuses.map((status) => ({
        ...status,
        tasks: tasks.filter((task) => task.status === status.value),
      })),
    [tasks],
  );

  /**
   * Exécute une action serveur et signale son issue. La revalidation renvoyée
   * par l action rafraichit la projection : aucun etat local a resynchroniser.
   */
  const runAction = (
    mutation: () => Promise<ActionResult>,
    successTitle: string,
  ) => {
    startSaving(async () => {
      const result = await mutation();

      notify(
        result.ok
          ? { title: successTitle, tone: "success" }
          : {
              title: "Action refusée",
              description: result.error ?? "L operation a échoué.",
              tone: "error",
            },
      );
    });
  };

  const updateStatus = (taskId: string, nextStatus: RemediationStatus) => {
    startSaving(async () => {
      applyOptimisticStatus({ taskId, nextStatus });
      notify({
        title: "Statut mis à jour",
        description: `La tâche est maintenant « ${statuses.find(({ value }) => value === nextStatus)?.label} ».`,
        tone: "success",
      });

      const result = await updateTaskStatusAction(taskId, nextStatus);

      if (!result.ok) {
        notify({
          title: "Modification refusée",
          description: result.error ?? "Le statut n’a pas pu être enregistré.",
          tone: "error",
        });
      }
    });
  };

  return (
    <div className="space-y-7">
      <PageHeader
        actions={
          <div
            aria-label="Mode d’affichage"
            className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
            role="group"
          >
            <Button
              aria-pressed={view === "kanban"}
              className={cn(view === "kanban" && "bg-slate-100 text-slate-950")}
              onClick={() => setView("kanban")}
              size="sm"
              variant="ghost"
            >
              <LayoutGrid aria-hidden="true" className="size-4" />
              Vue kanban
            </Button>
            <Button
              aria-pressed={view === "table"}
              className={cn(view === "table" && "bg-slate-100 text-slate-950")}
              onClick={() => setView("table")}
              size="sm"
              variant="ghost"
            >
              <List aria-hidden="true" className="size-4" />
              Vue tableau
            </Button>
          </div>
        }
        description="Pilotez chaque correction avec un responsable, une échéance et une traçabilité complète."
        eyebrow="Réduction du risque"
        title="Remédiation"
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              À traiter
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-950">
              {
                tasks.filter(
                  ({ status }) => !["fixed", "accepted"].includes(status),
                ).length
              }
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Échéances proches
            </p>
            <p className="mt-2 text-2xl font-bold text-red-700">2</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Clôturées
            </p>
            <p className="mt-2 text-2xl font-bold text-emerald-700">
              {
                tasks.filter(({ status }) =>
                  ["fixed", "accepted"].includes(status),
                ).length
              }
            </p>
          </CardContent>
        </Card>
      </div>

      {view === "kanban" ? (
        <div
          aria-label="Tableau kanban de remédiation"
          className="flex snap-x gap-4 overflow-x-auto pb-3"
        >
          {groupedTasks.map((group) => (
            <section
              className="w-[290px] shrink-0 snap-start rounded-2xl bg-slate-100/75 p-3"
              key={group.value}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <StatusBadge status={group.value} />
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600">
                  {group.tasks.length}
                </span>
              </div>
              <div className="space-y-3">
                {group.tasks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-600">
                    Aucune tâche
                  </div>
                ) : (
                  group.tasks.map((task) => (
                    <button
                      className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition outline-none hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-visible:ring-2 focus-visible:ring-cyan-500"
                      key={task.id}
                      onClick={() => setSelectedId(task.id)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <PriorityBadge priority={task.priority} />
                        <span className="text-[11px] font-medium text-slate-500">
                          {findAssetName(assets, task.assetId)}
                        </span>
                      </div>
                      <h2 className="mt-3 text-sm leading-5 font-semibold text-slate-950">
                        {task.title}
                      </h2>
                      <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                        <span className="flex items-center gap-1.5">
                          <UserRound aria-hidden="true" className="size-3.5" />
                          {task.owner}
                        </span>
                        <span>{task.dueDate.replace(" 2026", "")}</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Tâche</th>
                  <th className="px-5 py-3.5">Actif</th>
                  <th className="px-5 py-3.5">Responsable</th>
                  <th className="px-5 py-3.5">Priorité</th>
                  <th className="px-5 py-3.5">Échéance</th>
                  <th className="px-5 py-3.5">Statut</th>
                  <th className="px-5 py-3.5">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((task) => (
                  <tr className="hover:bg-slate-50/70" key={task.id}>
                    <td className="px-5 py-4 font-semibold text-slate-950">
                      {task.title}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {findAssetName(assets, task.assetId)}
                    </td>
                    <td className="px-5 py-4 text-slate-600">{task.owner}</td>
                    <td className="px-5 py-4">
                      <PriorityBadge priority={task.priority} />
                    </td>
                    <td className="px-5 py-4 text-slate-600">{task.dueDate}</td>
                    <td className="w-48 px-5 py-4">
                      <Select
                        aria-label={`Statut de ${task.title}`}
                        disabled={!canWrite || isSaving}
                        onChange={(event) =>
                          updateStatus(
                            task.id,
                            event.target.value as RemediationStatus,
                          )
                        }
                        value={task.status}
                      >
                        {statuses.map((status) => (
                          <option key={status.value} value={status.value}>
                            {status.label}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        onClick={() => setSelectedId(task.id)}
                        size="sm"
                        variant="secondary"
                      >
                        Détails
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Drawer
        description={
          selectedTask
            ? `${findAssetName(assets, selectedTask.assetId)} · échéance ${selectedTask.dueDate}`
            : undefined
        }
        onOpenChange={(open) => !open && setSelectedId(null)}
        open={Boolean(selectedTask)}
        title={selectedTask?.title ?? "Détail de la remédiation"}
      >
        {selectedTask ? (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={selectedTask.status} />
              <PriorityBadge priority={selectedTask.priority} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <UserRound className="size-4" />
                  Responsable
                </p>
                {canWrite ? (
                  <Select
                    aria-label={`Responsable de ${selectedTask.title}`}
                    className="mt-2"
                    disabled={isSaving}
                    onChange={(event) =>
                      runAction(
                        () =>
                          assignOwnerAction(
                            selectedTask.id,
                            event.target.value || null,
                          ),
                        "Responsable mis à jour",
                      )
                    }
                    value={selectedTask.ownerId ?? ""}
                  >
                    <option value="">Non assignée</option>
                    {owners.map((owner) => (
                      <option key={owner.id} value={owner.id}>
                        {owner.name}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {selectedTask.owner}
                  </p>
                )}
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <CalendarDays className="size-4" />
                  Échéance
                </p>
                {canWrite ? (
                  <Input
                    aria-label={`Échéance de ${selectedTask.title}`}
                    className="mt-2"
                    defaultValue={selectedTask.dueDateIso ?? ""}
                    disabled={isSaving}
                    onChange={(event) =>
                      runAction(
                        () =>
                          updateTaskDetailsAction({
                            dueDate: event.target.value || null,
                            notes: selectedTask.notes || null,
                            priority: selectedTask.priority,
                            taskId: selectedTask.id,
                          }),
                        "Échéance mise à jour",
                      )
                    }
                    type="date"
                  />
                ) : (
                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {selectedTask.dueDate}
                  </p>
                )}
              </div>
            </div>

            {canWrite ? (
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Priorité
                </p>
                <Select
                  aria-label={`Priorité de ${selectedTask.title}`}
                  className="mt-2"
                  disabled={isSaving}
                  onChange={(event) =>
                    runAction(
                      () =>
                        updateTaskDetailsAction({
                          dueDate: selectedTask.dueDateIso,
                          notes: selectedTask.notes || null,
                          priority: event.target.value,
                          taskId: selectedTask.id,
                        }),
                      "Priorité mise à jour",
                    )
                  }
                  value={selectedTask.priority}
                >
                  <option value="urgent">Urgente</option>
                  <option value="high">Haute</option>
                  <option value="normal">Normale</option>
                  <option value="low">Basse</option>
                </Select>
              </div>
            ) : null}

            <section>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                <MessageSquareText className="size-4 text-blue-700" />
                Notes
              </h3>
              <p className="mt-2 rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-600">
                {selectedTask.notes || "Aucune note."}
              </p>
            </section>

            {canWrite ? (
              <section>
                <h3 className="text-sm font-semibold text-slate-950">
                  Ajouter un commentaire
                </h3>
                <form
                  className="mt-2 flex gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const value = comment.trim();
                    if (value.length === 0) return;

                    setComment("");
                    runAction(
                      () => addCommentAction(selectedTask.id, value),
                      "Commentaire ajouté",
                    );
                  }}
                >
                  <Input
                    aria-label="Nouveau commentaire"
                    disabled={isSaving}
                    onChange={(event) => setComment(event.target.value)}
                    placeholder="Observation, décision, point de blocage…"
                    value={comment}
                  />
                  <Button disabled={isSaving || comment.trim().length === 0}>
                    Publier
                  </Button>
                </form>
              </section>
            ) : null}
            <section>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                <History className="size-4 text-blue-700" />
                Historique
              </h3>
              <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
                {selectedTask.history.map((item) => (
                  <li key={item.id}>
                    <p className="text-sm font-medium text-slate-800">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{item.date}</p>
                  </li>
                ))}
              </ol>
            </section>
            <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-5">
              <Link
                className={buttonVariants({ variant: "secondary" })}
                href={`/vulnerabilites/${selectedTask.vulnerabilityId}`}
              >
                Voir la vulnérabilité
              </Link>
              {canWrite && selectedTask.status !== "fixed" ? (
                <Button
                  disabled={isSaving}
                  onClick={() => updateStatus(selectedTask.id, "fixed")}
                >
                  <CheckCircle2 className="size-4" />
                  Marquer comme corrigée
                </Button>
              ) : null}
              {canWrite &&
              !(["fixed", "accepted"] as RemediationStatus[]).includes(
                selectedTask.status,
              ) ? (
                <ConfirmationDialog
                  confirmLabel="Accepter le risque"
                  description="Cette décision restera visible dans l’historique de la tâche. Elle n’efface pas la vulnérabilité."
                  onConfirm={() => updateStatus(selectedTask.id, "accepted")}
                  title="Confirmer l’acceptation du risque"
                  trigger={<Button variant="ghost">Accepter le risque</Button>}
                />
              ) : null}
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
