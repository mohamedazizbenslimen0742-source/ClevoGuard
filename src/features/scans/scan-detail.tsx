"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock3,
  FileSearch,
  RefreshCcw,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useToast } from "@/components/feedback/toast-provider";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants, Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Progress } from "@/components/ui/progress";
import { StatusBadge } from "@/components/ui/status-badge";
import type { Asset, Scan } from "@/domain/types";
import { cn } from "@/lib/cn";

const pipeline = [
  "Fichier reçu",
  "XML validé",
  "Données normalisées",
  "Identifiants anonymisés",
  "Résultats indexés",
];

export function ScanDetail({ assets, scan }: { assets: Asset[]; scan: Scan }) {
  const [retrying, setRetrying] = useState(false);
  const { notify } = useToast();
  const asset = assets.find(({ id }) => id === scan.assetId);

  const retry = () => {
    setRetrying(true);
    notify({
      title: "Nouvelle tentative planifiée",
      description: "Le fichier de démonstration sera réévalué localement.",
      tone: "info",
    });
  };

  return (
    <div className="space-y-7">
      <Link
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-700"
        href="/scans"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Retour aux scans
      </Link>
      <PageHeader
        actions={<StatusBadge status={retrying ? "processing" : scan.status} />}
        description={`${asset?.name} · ${scan.type === "initial" ? "Scan initial" : "Scan de validation"} · ${scan.scanDate}`}
        eyebrow="Détail du scan"
        title={scan.name}
      />

      {scan.status === "failed" && !retrying ? (
        <ErrorState
          description={scan.warnings[0] ?? "Le rapport n’a pas pu être traité."}
          onRetry={retry}
          title="Import interrompu"
        />
      ) : (
        <>
          <section
            aria-label="Indicateurs du scan"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {[
              ["Résultats", scan.findings.toString()],
              ["Critiques", scan.criticalFindings.toString()],
              ["Durée", retrying ? "En cours" : scan.duration],
              ["Importé par", scan.importedBy],
            ].map(([label, value]) => (
              <Card key={label}>
                <CardContent className="pt-5">
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">
                    {value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </section>

          <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
            <Card>
              <CardHeader>
                <CardTitle>Pipeline de traitement</CardTitle>
                <CardDescription>
                  Étapes simulées de préparation du rapport, sans parsing réel.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-1">
                  {pipeline.map((label, index) => {
                    const completed = !retrying || index < 2;
                    return (
                      <div
                        className="flex items-center gap-4 rounded-xl p-3"
                        key={label}
                      >
                        <div
                          className={cn(
                            "grid size-8 place-items-center rounded-full",
                            completed
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-blue-50 text-blue-700",
                          )}
                        >
                          {completed ? (
                            <Check aria-hidden="true" className="size-4" />
                          ) : (
                            <Clock3 aria-hidden="true" className="size-4" />
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-slate-800">
                            {label}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {completed ? "Terminé" : "En attente"}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {retrying ? (
                  <Progress
                    className="mt-5"
                    label="Nouvelle tentative"
                    value={38}
                  />
                ) : null}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Qualité de l’import</CardTitle>
                <CardDescription>
                  Contrôles réalisés sur la démonstration.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    icon: ShieldCheck,
                    label: "Structure XML conforme",
                    tone: "text-emerald-700 bg-emerald-50",
                  },
                  {
                    icon: FileSearch,
                    label: `${scan.warnings.length} avertissement${scan.warnings.length > 1 ? "s" : ""}`,
                    tone: scan.warnings.length
                      ? "text-amber-800 bg-amber-50"
                      : "text-emerald-700 bg-emerald-50",
                  },
                ].map(({ icon: Icon, label, tone }) => (
                  <div
                    className={cn(
                      "flex items-center gap-3 rounded-xl p-4",
                      tone,
                    )}
                    key={label}
                  >
                    <Icon aria-hidden="true" className="size-5" />
                    <span className="text-sm font-semibold">{label}</span>
                  </div>
                ))}
                {scan.warnings.map((warning) => (
                  <div
                    className="flex gap-2 rounded-xl border border-amber-200 p-3 text-xs leading-5 text-amber-900"
                    key={warning}
                  >
                    <AlertTriangle
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0"
                    />
                    {warning}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-3">
        <Link
          className={cn(buttonVariants({ variant: "secondary" }))}
          href="/vulnerabilites"
        >
          Voir les vulnérabilités
        </Link>
        <Button
          onClick={() =>
            notify({
              title: "Actualisation terminée",
              description: "Les données simulées sont déjà à jour.",
              tone: "success",
            })
          }
          variant="secondary"
        >
          <RefreshCcw aria-hidden="true" className="size-4" />
          Actualiser
        </Button>
      </div>
    </div>
  );
}
