"use client";

import {
  CircleAlert,
  Download,
  EyeOff,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { useState, useTransition } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { regenerateReportAction } from "@/features/reports/actions";
import type { ReportHistoryEntry } from "@/server/services/report.service";

/**
 * Historique des rapports produits.
 *
 * Chaque ligne désigne un document figé, téléchargeable tel qu'il a été remis.
 * Régénérer n'écrase rien : une nouvelle entrée apparaît en tête, et l'ancienne
 * reste disponible — sans quoi un rapport déjà diffusé pourrait changer de
 * contenu après coup.
 */

const statusStyles: Record<ReportHistoryEntry["status"], string> = {
  READY: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  QUEUED: "bg-slate-100 text-slate-600 ring-slate-500/15",
  FAILED: "bg-red-50 text-red-700 ring-red-600/15",
};

const statusLabels: Record<ReportHistoryEntry["status"], string> = {
  READY: "Disponible",
  QUEUED: "En attente",
  FAILED: "Échec",
};

export function ReportHistory({
  canGenerate,
  reports,
}: {
  canGenerate: boolean;
  reports: ReportHistoryEntry[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function regenerate(reportId: string): void {
    setError(null);
    setPendingId(reportId);

    startTransition(async () => {
      const result = await regenerateReportAction(reportId);

      if (!result.ok) setError(result.error ?? "La régénération a échoué.");

      setPendingId(null);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Historique des rapports</CardTitle>
        <CardDescription>
          Chaque rapport reste consultable dans l’état exact où il a été
          produit. Régénérer crée une nouvelle entrée sans modifier les
          précédentes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error !== null ? (
          <div
            className="mb-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3"
            role="alert"
          >
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-red-700"
            />
            <p className="min-w-0 flex-1 text-sm leading-6 text-red-800">
              {error}
            </p>
          </div>
        ) : null}

        {reports.length === 0 ? (
          <EmptyState
            description="Aucun rapport n’a encore été produit. Choisissez un type et un périmètre ci-dessus, puis lancez une génération."
            title="Historique vide"
          />
        ) : (
          /*
            Le tableau large n'apparaît qu'à partir de `lg`. Ses six colonnes
            imposent 720 px, ce qui déborde encore d'une tablette une fois les
            marges déduites ; la liste en cartes ci-dessous se lit de toute
            façon mieux en deçà. C'est le parti déjà retenu pour l'inventaire
            des actifs.
          */
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <caption className="sr-only">
                Rapports produits, du plus récent au plus ancien
              </caption>
              <thead>
                <tr className="border-b border-slate-200">
                  <th
                    className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase"
                    scope="col"
                  >
                    Rapport
                  </th>
                  <th
                    className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase"
                    scope="col"
                  >
                    Périmètre
                  </th>
                  <th
                    className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase"
                    scope="col"
                  >
                    Auteur
                  </th>
                  <th
                    className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase"
                    scope="col"
                  >
                    Généré le
                  </th>
                  <th
                    className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase"
                    scope="col"
                  >
                    État
                  </th>
                  <th className="px-3 py-2" scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr
                    className="border-b border-slate-100 align-top"
                    key={report.id}
                  >
                    <td className="px-3 py-3">
                      <p className="text-sm font-semibold text-slate-900">
                        {report.kindLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {[
                          report.pageCount === null
                            ? null
                            : `${report.pageCount} page(s)`,
                          report.sizeLabel,
                        ]
                          .filter((part) => part !== null)
                          .join(" · ") || "—"}
                      </p>
                      {report.errorMessage === null ? null : (
                        <p className="mt-1 text-xs text-red-700">
                          {report.errorMessage}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-sm text-slate-700">
                        {report.scopeLabel}
                      </p>
                      {report.anonymised ? (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                          <EyeOff aria-hidden="true" className="size-3" />
                          Anonymisé
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs text-amber-700">
                          Noms d’actifs visibles
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-sm text-slate-700">
                      {report.generatedByLabel}
                    </td>
                    <td className="px-3 py-3 text-sm text-slate-700">
                      {report.createdAtLabel}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${statusStyles[report.status]}`}
                      >
                        {statusLabels[report.status]}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        {report.status === "READY" ? (
                          <a
                            className={buttonVariants({
                              size: "sm",
                              variant: "secondary",
                            })}
                            download={report.fileName ?? undefined}
                            href={`/api/reports/${report.id}/download`}
                          >
                            <Download aria-hidden="true" className="size-4" />
                            Télécharger
                          </a>
                        ) : null}

                        {canGenerate ? (
                          <Button
                            disabled={isPending}
                            onClick={() => regenerate(report.id)}
                            size="sm"
                            variant="ghost"
                          >
                            {isPending && pendingId === report.id ? (
                              <LoaderCircle
                                aria-hidden="true"
                                className="size-4 animate-spin"
                              />
                            ) : (
                              <RefreshCw
                                aria-hidden="true"
                                className="size-4"
                              />
                            )}
                            Régénérer
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reports.length > 0 ? (
          <div className="grid gap-3 lg:hidden">
            {reports.map((report) => (
              <div
                className="rounded-xl border border-slate-200 p-4"
                key={report.id}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {report.kindLabel}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {report.scopeLabel}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${statusStyles[report.status]}`}
                  >
                    {statusLabels[report.status]}
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-600">
                  {report.createdAtLabel} · {report.generatedByLabel}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {[
                    report.pageCount === null
                      ? null
                      : `${report.pageCount} page(s)`,
                    report.sizeLabel,
                    report.anonymised ? "Anonymisé" : "Noms d’actifs visibles",
                  ]
                    .filter((part) => part !== null)
                    .join(" · ")}
                </p>

                {report.errorMessage === null ? null : (
                  <p className="mt-1 text-xs text-red-700">
                    {report.errorMessage}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {report.status === "READY" ? (
                    <a
                      className={buttonVariants({
                        size: "sm",
                        variant: "secondary",
                      })}
                      download={report.fileName ?? undefined}
                      href={`/api/reports/${report.id}/download`}
                    >
                      <Download aria-hidden="true" className="size-4" />
                      Télécharger
                    </a>
                  ) : null}

                  {canGenerate ? (
                    <Button
                      disabled={isPending}
                      onClick={() => regenerate(report.id)}
                      size="sm"
                      variant="ghost"
                    >
                      {isPending && pendingId === report.id ? (
                        <LoaderCircle
                          aria-hidden="true"
                          className="size-4 animate-spin"
                        />
                      ) : (
                        <RefreshCw aria-hidden="true" className="size-4" />
                      )}
                      Régénérer
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
