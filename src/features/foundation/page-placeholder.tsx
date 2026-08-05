import { CheckCircle2, CircleDashed, type LucideIcon } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";

interface PagePlaceholderProps {
  description: string;
  icon: LucideIcon;
  nextStep: string;
  title: string;
}

export function PagePlaceholder({
  description,
  icon: Icon,
  nextStep,
  title,
}: PagePlaceholderProps) {
  return (
    <div className="space-y-7">
      <PageHeader
        description={description}
        eyebrow="Espace ClevoGuard"
        title={title}
      />

      <Card className="overflow-hidden">
        <div className="h-1 bg-blue-600" />
        <CardContent className="p-0 sm:p-0">
          <EmptyState
            description={`Le socle de ce module est prêt. ${nextStep}`}
            icon={Icon}
            title="Module prêt à être connecté"
          />
          <div className="grid border-t border-slate-100 sm:grid-cols-3">
            {[
              ["Navigation", "Route active et vérifiée"],
              ["Expérience", "États et accessibilité prêts"],
              ["Données", "Connexion prévue plus tard"],
            ].map(([label, detail], index) => (
              <div
                className="flex items-start gap-3 border-slate-100 px-5 py-4 sm:border-l sm:first:border-l-0"
                key={label}
              >
                {index < 2 ? (
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-emerald-600"
                  />
                ) : (
                  <CircleDashed
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-slate-400"
                  />
                )}
                <div>
                  <p className="text-xs font-semibold text-slate-800">
                    {label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm">
        <div>
          <p className="text-sm font-medium text-slate-800">
            État de la fondation
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Aucune logique métier n’est activée dans cette phase.
          </p>
        </div>
        <StatusBadge label="Prêt" status="healthy" />
      </div>
    </div>
  );
}
