"use client";

import { BellRing, Check, Trash2 } from "lucide-react";

import { useToast } from "@/components/feedback/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function DesignSystemActions() {
  const { notify } = useToast();

  return (
    <div className="flex flex-wrap gap-3">
      <Button
        onClick={() =>
          notify({
            title: "Notification fonctionnelle",
            description: "Le système de feedback est prêt.",
            tone: "success",
          })
        }
        variant="secondary"
      >
        <BellRing aria-hidden="true" className="size-4" />
        Tester une notification
      </Button>
      <ConfirmationDialog
        confirmLabel="Valider le test"
        description="Cette démonstration vérifie la gestion du focus, du clavier et des actions de confirmation. Aucune donnée ne sera supprimée."
        onConfirm={() =>
          notify({
            title: "Confirmation validée",
            description: "Le dialogue accessible fonctionne correctement.",
            tone: "info",
          })
        }
        title="Tester le dialogue de confirmation ?"
        trigger={
          <Button variant="secondary">
            <Trash2 aria-hidden="true" className="size-4" />
            Tester une confirmation
          </Button>
        }
      />
      <Button disabled>
        <Check aria-hidden="true" className="size-4" />
        Action indisponible
      </Button>
    </div>
  );
}
