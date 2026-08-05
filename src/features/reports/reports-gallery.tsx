"use client";

import {
  ClipboardCheck,
  Eye,
  FileBarChart,
  FileDown,
  FileText,
  LoaderCircle,
  TriangleAlert,
  Wrench,
  X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import { useState, useTransition, type ComponentType } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import {
  generateReportAction,
  previewReportAction,
} from "@/features/reports/actions";
import { ReportHistory } from "@/features/reports/report-history";
import { SnapshotPreview } from "@/features/reports/snapshot-preview";
import type { ReportKind, ReportSnapshot } from "@/server/reports/snapshot";
import type {
  ComparisonOption,
  ReportHistoryEntry,
  ReportScopeOption,
} from "@/server/services/report.service";

/**
 * Page Rapports.
 *
 * L'aperçu et la génération partagent le même instantané côté serveur : ce que
 * l'utilisateur consulte avant de produire le document est exactement ce que le
 * PDF contiendra. Aucun rendu de démonstration n'est affiché à la place.
 */

interface ReportDefinition {
  audience: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  kind: ReportKind;
  title: string;
}

const definitions: ReportDefinition[] = [
  {
    kind: "EXECUTIVE",
    title: "Rapport exécutif",
    description:
      "Une lecture concise du niveau de risque, des tendances et des décisions attendues.",
    audience: "Direction & RSSI",
    icon: FileBarChart,
  },
  {
    kind: "TECHNICAL",
    title: "Rapport technique",
    description:
      "Les constats détaillés, preuves, CVE, ports exposés et corrections recommandées.",
    audience: "Blue Team & IT",
    icon: FileText,
  },
  {
    kind: "REMEDIATION",
    title: "Rapport de remédiation",
    description:
      "Les actions, responsables, échéances, retards et progrès de correction.",
    audience: "Responsables techniques",
    icon: Wrench,
  },
  {
    kind: "COMPARISON",
    title: "Rapport de validation",
    description:
      "L’écart entre un scan initial et un scan de validation : corrigés, persistants, nouveaux.",
    audience: "Audit & conformité",
    icon: ClipboardCheck,
  },
];

export function ReportsGallery({
  canGenerate,
  comparisons,
  reports,
  scopes,
}: {
  canGenerate: boolean;
  comparisons: ComparisonOption[];
  reports: ReportHistoryEntry[];
  scopes: ReportScopeOption[];
}) {
  const [kind, setKind] = useState<ReportKind>("EXECUTIVE");
  const [scopeValue, setScopeValue] = useState("all");
  const [comparisonId, setComparisonId] = useState(comparisons[0]?.id ?? "");
  const [anonymised, setAnonymised] = useState(true);
  const [includeAiContent, setIncludeAiContent] = useState(false);

  const [snapshot, setSnapshot] = useState<ReportSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const definition = definitions.find((entry) => entry.kind === kind);

  function currentPayload(): unknown {
    return {
      kind,
      scope: {
        anonymised,
        assetId:
          scopeValue === "all"
            ? null
            : (scopes.find((scope) => scope.value === scopeValue)?.assetId ??
              null),
        comparisonId: kind === "COMPARISON" ? comparisonId || null : null,
        includeAiContent,
      },
    };
  }

  function preview(): void {
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const result = await previewReportAction(currentPayload());

      if (!result.ok || result.snapshot === undefined) {
        setError(result.error ?? "L’aperçu a échoué.");
        return;
      }

      setSnapshot(result.snapshot);
    });
  }

  function generate(): void {
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const result = await generateReportAction(currentPayload());

      if (!result.ok) {
        setError(result.error ?? "La génération a échoué.");
        return;
      }

      setSnapshot(null);
      setNotice(
        `Rapport produit — ${result.pageCount} page(s). Il est disponible au téléchargement dans l’historique.`,
      );
    });
  }

  return (
    <div className="space-y-7">
      <PageHeader
        description="Produisez un document PDF daté et prêt à être transmis, à partir des données réelles de la plateforme."
        eyebrow="Restitution"
        title="Rapports"
      />

      <Card>
        <CardHeader>
          <CardTitle>Composer un rapport</CardTitle>
          <CardDescription>
            Choisissez le type de document et son périmètre, puis prévisualisez
            son contenu exact avant de le produire.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-800">
              Type de rapport
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {definitions.map((entry) => {
                const Icon = entry.icon;
                const selected = entry.kind === kind;

                return (
                  <label
                    className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors ${
                      selected
                        ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-600/20"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                    key={entry.kind}
                  >
                    <input
                      checked={selected}
                      className="mt-1 size-4 shrink-0 accent-blue-700"
                      name="report-kind"
                      onChange={() => {
                        setKind(entry.kind);
                        setSnapshot(null);
                        setNotice(null);
                      }}
                      type="radio"
                      value={entry.kind}
                    />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Icon aria-hidden="true" className="size-4" />
                        {entry.title}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-slate-600">
                        {entry.description}
                      </span>
                      <span className="mt-1 block text-xs font-medium text-slate-500">
                        {entry.audience}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-4 lg:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-800">
                Périmètre
              </span>
              <Select
                onChange={(event) => {
                  setScopeValue(event.target.value);
                  setSnapshot(null);
                }}
                value={scopeValue}
              >
                {scopes.map((scope) => (
                  <option key={scope.value} value={scope.value}>
                    {scope.label}
                  </option>
                ))}
              </Select>
            </label>

            {kind === "COMPARISON" ? (
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-800">
                  Comparaison à restituer
                </span>
                <Select
                  onChange={(event) => {
                    setComparisonId(event.target.value);
                    setSnapshot(null);
                  }}
                  value={comparisonId}
                >
                  <option value="">Sélectionner…</option>
                  {comparisons.map((comparison) => (
                    <option key={comparison.id} value={comparison.id}>
                      {comparison.label}
                    </option>
                  ))}
                </Select>
              </label>
            ) : null}
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <label className="flex items-start gap-3">
              <input
                checked={anonymised}
                className="mt-0.5 size-4 shrink-0 accent-blue-700"
                onChange={(event) => {
                  setAnonymised(event.target.checked);
                  setSnapshot(null);
                }}
                type="checkbox"
              />
              <span className="min-w-0 text-sm text-slate-700">
                <span className="font-semibold text-slate-900">
                  Anonymiser le document
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-slate-600">
                  Seuls les alias d’actifs figurent dans le rapport. Les
                  identifiants internes ne sont inclus dans aucun des deux
                  modes.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3">
              <input
                checked={includeAiContent}
                className="mt-0.5 size-4 shrink-0 accent-blue-700"
                disabled={kind !== "TECHNICAL"}
                onChange={(event) => {
                  setIncludeAiContent(event.target.checked);
                  setSnapshot(null);
                }}
                type="checkbox"
              />
              <span className="min-w-0 text-sm text-slate-700">
                <span className="font-semibold text-slate-900">
                  Inclure les analyses assistées par IA
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-slate-600">
                  Réservé au rapport technique. Les sections concernées sont
                  encadrées, étiquetées « Généré par IA » et accompagnées d’une
                  mention de non-fiabilité en fin de document.
                </span>
              </span>
            </label>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button disabled={isPending} onClick={preview} variant="secondary">
              {isPending ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : (
                <Eye aria-hidden="true" className="size-4" />
              )}
              Prévisualiser le contenu
            </Button>

            <Button
              disabled={!canGenerate || isPending}
              onClick={generate}
              title={
                canGenerate
                  ? undefined
                  : "Votre rôle ne permet pas de produire un rapport."
              }
            >
              {isPending ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : (
                <FileDown aria-hidden="true" className="size-4" />
              )}
              Générer le PDF
            </Button>
          </div>

          {!canGenerate ? (
            <p className="text-sm text-slate-500">
              Votre rôle permet de consulter et de télécharger les rapports
              existants, mais pas d’en produire de nouveaux.
            </p>
          ) : null}

          {error !== null ? (
            <div
              className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3"
              role="alert"
            >
              <TriangleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-red-700"
              />
              <p className="min-w-0 flex-1 text-sm leading-6 text-red-800">
                {error}
              </p>
            </div>
          ) : null}

          {notice !== null ? (
            <p
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              role="status"
            >
              {notice}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {snapshot !== null ? (
        <Dialog.Root onOpenChange={() => setSnapshot(null)} open>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/50" />
            <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[min(56rem,94vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
              <div className="mb-4 flex items-start justify-between gap-4">
                <div>
                  <Dialog.Title className="text-lg font-semibold text-slate-900">
                    Aperçu — {definition?.title ?? "Rapport"}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-sm text-slate-600">
                    Contenu exact du document. Le PDF reprend ces sections avec
                    la mise en page imprimable.
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  aria-label="Fermer l’aperçu"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X aria-hidden="true" className="size-4" />
                </Dialog.Close>
              </div>

              <SnapshotPreview snapshot={snapshot} />

              <div className="mt-5 flex flex-wrap justify-end gap-3">
                <Dialog.Close className={buttonVariants({ variant: "ghost" })}>
                  Fermer
                </Dialog.Close>
                {canGenerate ? (
                  <Button disabled={isPending} onClick={generate}>
                    <FileDown aria-hidden="true" className="size-4" />
                    Générer ce rapport
                  </Button>
                ) : null}
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      ) : null}

      <ReportHistory canGenerate={canGenerate} reports={reports} />
    </div>
  );
}
