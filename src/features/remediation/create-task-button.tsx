"use client";

import { ClipboardPlus, LoaderCircle } from "lucide-react";
import { useTransition } from "react";

import { useToast } from "@/components/feedback/toast-provider";
import { Button } from "@/components/ui/button";
import type { Severity } from "@/components/ui/severity-badge";
import type { Priority } from "@/domain/types";
import { createTaskAction } from "@/features/remediation/actions";

/**
 * Ouvre une tâche de remédiation depuis la fiche d'un constat.
 *
 * La priorité initiale découle de la sévérité : c'est le point de départ le
 * plus défendable en l'absence de contexte métier. Elle reste modifiable dans
 * l'espace de remédiation, où l'analyste dispose de tous les éléments.
 */
const priorityBySeverity: Record<Severity, Priority> = {
  critical: "urgent",
  high: "high",
  medium: "normal",
  low: "low",
  info: "low",
};

export function CreateTaskButton({
  findingId,
  severity,
}: {
  findingId: string;
  severity: Severity;
}) {
  const [isPending, startTransition] = useTransition();
  const { notify } = useToast();

  return (
    <Button
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          const result = await createTaskAction({
            dueDate: null,
            findingId,
            ownerId: null,
            priority: priorityBySeverity[severity],
          });

          notify(
            result.ok
              ? {
                  title: "Tâche de remédiation ouverte",
                  description:
                    "Assignez un responsable et une échéance depuis l’espace Remédiation.",
                  tone: "success",
                }
              : {
                  title: "Création impossible",
                  description:
                    result.error ?? "La tâche n’a pas pu être créée.",
                  tone: "error",
                },
          );
        })
      }
      variant="secondary"
    >
      {isPending ? (
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
      ) : (
        <ClipboardPlus aria-hidden="true" className="size-4" />
      )}
      Créer une tâche de remédiation
    </Button>
  );
}
