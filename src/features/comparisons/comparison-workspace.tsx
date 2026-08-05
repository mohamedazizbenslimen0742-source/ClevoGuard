"use client";

import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Fingerprint,
  GitCompareArrows,
  LoaderCircle,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { SeverityBadge } from "@/components/ui/severity-badge";
import type { ComparisonFinding } from "@/domain/types";
import { compareScansAction } from "@/features/comparisons/actions";
import { cn } from "@/lib/cn";

export interface ScanOption {
  assetId: string;
  assetName: string;
  id: string;
  label: string;
}

export interface ComparisonResult {
  baselineScanDate: string;
  baselineScanName: string;
  findings: ComparisonFinding[];
  fixedCount: number;
  newCount: number;
  persistentCount: number;
  remediationRate: number;
  riskScoreAfter: number;
  riskScoreBefore: number;
  validationScanDate: string;
  validationScanName: string;
}

type OutcomeFilter = "all" | ComparisonFinding["outcome"];

const outcomeLabels: Record<ComparisonFinding["outcome"], string> = {
  fixed: "Corrigée",
  persistent: "Persistante",
  new: "Nouvelle",
};

const outcomeStyles: Record<ComparisonFinding["outcome"], string> = {
  fixed: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  persistent: "bg-amber-50 text-amber-800 ring-amber-600/20",
  new: "bg-red-50 text-red-700 ring-red-600/15",
};

export function ComparisonWorkspace({
  canCompare,
  initialComparison,
  scans,
}: {
  canCompare: boolean;
  initialComparison: ComparisonResult | null;
  scans: ScanOption[];
}) {
  const [baselineId, setBaselineId] = useState(scans[0]?.id ?? "");
  const [validationId, setValidationId] = useState("");
  const [comparison, setComparison] = useState(initialComparison);
  const [outcome, setOutcome] = useState<OutcomeFilter>("all");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  /**
   * Seuls les scans du même actif que le scan initial sont proposés en
   * validation : la contrainte est appliquée par le serveur, l'interface se
   * contente de ne pas suggérer une combinaison qu'il refusera.
   */
  const baselineAsset = scans.find(({ id }) => id === baselineId)?.assetId;
  const validationOptions = scans.filter(
    (scan) => scan.assetId === baselineAsset && scan.id !== baselineId,
  );

  const filtered = useMemo(
    () =>
      (comparison?.findings ?? []).filter(
        (finding) => outcome === "all" || finding.outcome === outcome,
      ),
    [comparison, outcome],
  );

  const chartData = comparison
    ? [
        {
          corrigees: 0,
          etat: "Avant",
          persistantes: comparison.persistentCount,
        },
        {
          corrigees: comparison.fixedCount,
          etat: "Après",
          persistantes: comparison.persistentCount,
        },
      ]
    : [];

  function runComparison(): void {
    setError(null);

    startTransition(async () => {
      const result = await compareScansAction(baselineId, validationId);

      if (!result.ok || !result.comparison) {
        setError(result.error ?? "La comparaison a échoué.");
        return;
      }

      setComparison(result.comparison);
    });
  }

  const riskDelta = comparison
    ? comparison.riskScoreAfter - comparison.riskScoreBefore
    : 0;

  return (
    <div className="space-y-7">
      <PageHeader
        description="Mesurez précisément ce qui a été corrigé, ce qui persiste et ce qui vient d’apparaître entre deux scans."
        eyebrow="Validation des corrections"
        title="Comparaisons"
      />

      <Card>
        <CardHeader>
          <CardTitle>Sélectionner deux scans</CardTitle>
          <CardDescription>
            La comparaison n’est possible qu’entre deux scans terminés du même
            actif.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr_auto] lg:items-end">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-800">
                Scan initial
              </span>
              <Select
                onChange={(event) => {
                  setBaselineId(event.target.value);
                  setValidationId("");
                }}
                value={baselineId}
              >
                {scans.map((scan) => (
                  <option key={scan.id} value={scan.id}>
                    {scan.assetName} — {scan.label}
                  </option>
                ))}
              </Select>
            </label>

            <ArrowRight
              aria-hidden="true"
              className="mx-auto hidden size-5 shrink-0 text-slate-400 lg:mb-2.5 lg:block"
            />

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-800">
                Scan de validation
              </span>
              <Select
                onChange={(event) => setValidationId(event.target.value)}
                value={validationId}
              >
                <option value="">Sélectionner…</option>
                {validationOptions.map((scan) => (
                  <option key={scan.id} value={scan.id}>
                    {scan.label}
                  </option>
                ))}
              </Select>
            </label>

            <Button
              disabled={
                !canCompare || !baselineId || !validationId || isPending
              }
              onClick={runComparison}
            >
              {isPending ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : (
                <GitCompareArrows aria-hidden="true" className="size-4" />
              )}
              Comparer les scans
            </Button>
          </div>

          {validationOptions.length === 0 ? (
            <p className="text-sm text-slate-500">
              Cet actif ne dispose que d’un seul scan terminé : importez un scan
              de validation pour pouvoir comparer.
            </p>
          ) : null}

          {!canCompare ? (
            <p className="text-sm text-slate-500">
              Votre rôle permet de consulter les comparaisons enregistrées, mais
              pas d’en lancer de nouvelles.
            </p>
          ) : null}
        </CardContent>
      </Card>

      {error !== null ? (
        <div
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3"
          role="alert"
        >
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-red-700"
          />
          <p className="min-w-0 flex-1 text-sm leading-6 text-red-800">
            {error}
          </p>
        </div>
      ) : null}

      {comparison === null ? (
        <Card>
          <EmptyState
            description="Sélectionnez un scan initial et un scan de validation, puis lancez la comparaison."
            icon={GitCompareArrows}
            title="Aucune comparaison"
          />
        </Card>
      ) : (
        <>
          <section
            aria-label="Résultats de la comparaison"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {[
              {
                label: "Corrigées",
                tone: "text-emerald-700",
                value: `${comparison.fixedCount} corrigées`,
              },
              {
                label: "Persistantes",
                tone: "text-amber-700",
                value: `${comparison.persistentCount}`,
              },
              {
                label: "Nouvelles",
                tone: "text-red-700",
                value: `${comparison.newCount}`,
              },
              {
                label: "Taux de remédiation",
                tone: "text-blue-700",
                value: `${comparison.remediationRate} %`,
              },
            ].map((card) => (
              <Card key={card.label}>
                <CardContent className="pt-5">
                  <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    {card.label}
                  </p>
                  <p className={cn("mt-2 text-2xl font-bold", card.tone)}>
                    {card.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </section>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Évolution du risque</CardTitle>
                <CardDescription>
                  {comparison.baselineScanName} ({comparison.baselineScanDate})
                  → {comparison.validationScanName} (
                  {comparison.validationScanDate})
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-end gap-6">
                  <div>
                    <p className="text-xs text-slate-500">Avant</p>
                    <p className="text-3xl font-bold text-slate-900">
                      {comparison.riskScoreBefore}
                    </p>
                  </div>
                  <ArrowRight
                    aria-hidden="true"
                    className="mb-3 size-5 text-slate-400"
                  />
                  <div>
                    <p className="text-xs text-slate-500">Après</p>
                    <p className="text-3xl font-bold text-slate-900">
                      {comparison.riskScoreAfter}
                    </p>
                  </div>
                  <p
                    className={cn(
                      "mb-3 inline-flex items-center gap-1 text-sm font-semibold",
                      riskDelta <= 0 ? "text-emerald-700" : "text-red-700",
                    )}
                  >
                    {riskDelta <= 0 ? (
                      <ArrowDownRight className="size-4" />
                    ) : (
                      <ArrowUpRight className="size-4" />
                    )}
                    {Math.abs(riskDelta)} points
                  </p>
                </div>
                <p className="mt-4 text-xs leading-5 text-slate-500">
                  Le score est la moyenne des poids de sévérité des constats
                  observés lors de chaque scan.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Répartition avant / après</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-56 w-full" data-testid="comparison-chart">
                  <BarChart
                    data={chartData}
                    responsive
                    style={{ height: "100%", width: "100%" }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="etat" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="persistantes"
                      fill="#d97706"
                      name="Persistantes"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="corrigees"
                      fill="#059669"
                      name="Corrigées"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Détail des constats</CardTitle>
                <CardDescription className="mt-1">
                  {filtered.length} constat(s) affiché(s)
                </CardDescription>
              </div>
              <label>
                <span className="sr-only">Filtrer par résultat</span>
                <Select
                  onChange={(event) =>
                    setOutcome(event.target.value as OutcomeFilter)
                  }
                  value={outcome}
                >
                  <option value="all">Tous les résultats</option>
                  <option value="fixed">Corrigées</option>
                  <option value="persistent">Persistantes</option>
                  <option value="new">Nouvelles</option>
                </Select>
              </label>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Constat</th>
                    <th className="px-4 py-3">Sévérité</th>
                    <th className="px-4 py-3">Résultat</th>
                    <th className="px-4 py-3">CVSS avant</th>
                    <th className="px-4 py-3">CVSS après</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((finding) => (
                    <tr className="hover:bg-slate-50/70" key={finding.id}>
                      <td className="px-4 py-3">
                        <Link
                          className="font-semibold text-slate-900 hover:text-blue-700"
                          href={`/vulnerabilites/${finding.id}`}
                        >
                          {finding.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <SeverityBadge severity={finding.severity} />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
                            outcomeStyles[finding.outcome],
                          )}
                        >
                          {outcomeLabels[finding.outcome]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums">
                        {finding.cvssBefore ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums">
                        {finding.cvssAfter ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Fingerprint aria-hidden="true" className="size-4 text-blue-700" />
            Méthode de rapprochement
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-6 text-slate-600">
          <p>
            Deux constats sont rapprochés par une empreinte stable —{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
              alias d’actif | OID NVT | port | protocole
            </code>{" "}
            — et jamais par leur titre, qui varie d’une version de flux OpenVAS
            à l’autre.
          </p>
          <p>
            Un titre, une description ou une sévérité modifiés laissent donc le
            constat <strong>persistant</strong>. Un même test observé sur un
            port différent constitue en revanche deux constats distincts : un{" "}
            <strong>corrigé</strong> et un <strong>nouveau</strong>.
          </p>
          <p className="text-slate-500">
            Limite connue : lorsqu’un rapport ne fournit aucun identifiant NVT,
            l’empreinte est dérivée du titre. Si ce titre change également entre
            deux scans, le constat apparaîtra comme corrigé puis nouveau.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
