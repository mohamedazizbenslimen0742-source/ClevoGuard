import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ShieldAlert,
  Siren,
  Wrench,
} from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricCard } from "@/components/ui/metric-card";
import { Progress } from "@/components/ui/progress";
import { RiskScore } from "@/components/ui/risk-score";
import { SeverityBadge } from "@/components/ui/severity-badge";
import { StatusBadge } from "@/components/ui/status-badge";
import type {
  Asset,
  DashboardMetrics,
  RemediationTask,
  Scan,
  SeverityDatum,
  TrendDatum,
  Vulnerability,
} from "@/domain/types";
import {
  SeverityDistributionChart,
  VulnerabilityTrendChart,
} from "@/features/dashboard/dashboard-charts";

interface OverviewProps {
  assets: Asset[];
  metrics: DashboardMetrics;
  scans: Scan[];
  severityDistribution: SeverityDatum[];
  tasks: RemediationTask[];
  trend: TrendDatum[];
  vulnerabilities: Vulnerability[];
}

export function Overview({
  assets,
  metrics: dashboardMetrics,
  scans,
  severityDistribution,
  tasks: remediationTasks,
  trend,
  vulnerabilities,
}: OverviewProps) {
  const getAsset = (assetId: string) => assets.find(({ id }) => id === assetId);

  const exposedAssets = [...assets].sort(
    (left, right) => right.riskScore - left.riskScore,
  );
  const latestScans = scans.slice(0, 4);
  const urgentTasks = remediationTasks
    .filter(
      ({ priority, status }) => priority === "urgent" && status !== "fixed",
    )
    .slice(0, 3);
  const priorityCount = vulnerabilities.filter(
    ({ severity, status }) =>
      (severity === "critical" || severity === "high") &&
      status !== "fixed" &&
      status !== "false_positive",
  ).length;

  return (
    <div className="space-y-7">
      <PageHeader
        description="Une baisse de 9 vulnérabilités ouvertes ce mois-ci, mais trois expositions critiques exigent encore une action immédiate."
        eyebrow="Centre des opérations"
        title="Vue d’ensemble"
      />

      <div className="flex flex-col gap-4 rounded-2xl border border-orange-200 bg-orange-50/70 px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-orange-100 text-orange-700">
            <Siren aria-hidden="true" className="size-[18px]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-orange-950">
              Priorité du jour : réduire l’exposition de VPS-173
            </p>
            <p className="mt-1 text-sm leading-6 text-orange-900/75">
              Deux vulnérabilités critiques persistent après validation. La
              correction OpenSSH est attendue avant le 5 août.
            </p>
          </div>
        </div>
        <Link
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-orange-700 px-4 text-sm font-semibold text-white outline-none hover:bg-orange-800 focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
          href="/remediation"
        >
          Voir les actions
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>

      <section
        aria-label="Indicateurs principaux"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6"
      >
        <Card className="sm:col-span-2 xl:col-span-1 2xl:col-span-1">
          <CardContent className="flex items-center justify-between gap-4 pt-5 sm:pt-6">
            <div>
              <p className="text-xs font-semibold tracking-[0.1em] text-slate-500 uppercase">
                Risque global
              </p>
              <p className="mt-2 text-sm font-semibold text-orange-700">
                Élevé · stable
              </p>
              <p className="mt-1 text-xs text-slate-500">Objectif : &lt; 50</p>
            </div>
            <RiskScore score={dashboardMetrics.riskScore} size="md" />
          </CardContent>
        </Card>
        <MetricCard
          detail="4 sur 4 joignables"
          icon={Boxes}
          label="Actifs surveillés"
          value={dashboardMetrics.monitoredAssets}
        />
        <MetricCard
          detail="−9 depuis juillet"
          icon={ShieldAlert}
          label="Vulnérabilités ouvertes"
          trend={
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <ArrowDownRight className="size-3.5" />
              22 %
            </span>
          }
          value={dashboardMetrics.openVulnerabilities}
        />
        <MetricCard
          detail="2 sur VPS-173"
          icon={Siren}
          label="Vulnérabilités critiques"
          tone="critical"
          value={dashboardMetrics.criticalVulnerabilities}
        />
        <MetricCard
          detail="+11 points ce mois-ci"
          icon={Wrench}
          label="Taux de remédiation"
          tone="success"
          value={`${dashboardMetrics.remediationRate} %`}
        />
        <MetricCard
          detail={dashboardMetrics.lastScan}
          icon={CalendarClock}
          label="Dernier scan"
          value="VPS-173"
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Distribution par sévérité</CardTitle>
            <CardDescription>
              {dashboardMetrics.openVulnerabilities} vulnérabilités ouvertes,
              dont {priorityCount} nécessitent un traitement prioritaire.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SeverityDistributionChart data={severityDistribution} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Évolution des vulnérabilités</CardTitle>
            <CardDescription>
              La tendance s’inverse : les corrections dépassent désormais les
              nouvelles détections.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <VulnerabilityTrendChart data={trend} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.25fr]">
        <Card>
          <CardHeader>
            <CardTitle>Actifs les plus exposés</CardTitle>
            <CardDescription>
              Risque pondéré par criticité métier et sévérité.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {exposedAssets.map((asset) => (
              <div key={asset.id}>
                <div className="mb-2 flex items-center justify-between gap-4">
                  <div>
                    <Link
                      className="text-sm font-semibold text-slate-900 hover:text-blue-700"
                      href={`/actifs?asset=${asset.id}`}
                    >
                      {asset.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {asset.openFindings} ouvertes · {asset.environment}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {asset.riskScore}/100
                  </span>
                </div>
                <Progress
                  label={`Risque de ${asset.name}`}
                  value={asset.riskScore}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Derniers scans</CardTitle>
              <CardDescription className="mt-1">
                Activité d’analyse la plus récente.
              </CardDescription>
            </div>
            <Link
              className="text-sm font-semibold text-blue-700 hover:text-blue-800"
              href="/scans"
            >
              Tous les scans
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {latestScans.map((scan) => {
              const asset = getAsset(scan.assetId);
              return (
                <Link
                  className="flex items-center gap-3 rounded-xl border border-transparent p-3 transition hover:border-slate-200 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:outline-none"
                  href={`/scans/${scan.id}`}
                  key={scan.id}
                >
                  <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700">
                    <Activity aria-hidden="true" className="size-[18px]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {scan.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {asset?.name} · {scan.scanDate}
                    </p>
                  </div>
                  <StatusBadge status={scan.status} />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Actions urgentes</CardTitle>
            <CardDescription className="mt-1">
              Décisions qui réduiront le plus rapidement le risque global.
            </CardDescription>
          </div>
          <StatusBadge
            label={`${urgentTasks.length} prioritaires`}
            status="attention"
          />
        </CardHeader>
        <CardContent className="grid gap-3 lg:grid-cols-3">
          {urgentTasks.length === 0 ? (
            <EmptyState
              className="lg:col-span-3"
              description="Toutes les actions urgentes ont été traitées."
              icon={CheckCircle2}
              title="Aucune action urgente"
            />
          ) : (
            urgentTasks.map((task) => {
              const vulnerability = vulnerabilities.find(
                ({ id }) => id === task.vulnerabilityId,
              );
              const asset = getAsset(task.assetId);
              return (
                <Link
                  className="rounded-xl border border-slate-200 p-4 transition outline-none hover:border-blue-200 hover:bg-blue-50/40 focus-visible:ring-2 focus-visible:ring-cyan-500"
                  href="/remediation"
                  key={task.id}
                >
                  <div className="flex items-center justify-between gap-3">
                    <SeverityBadge
                      severity={vulnerability?.severity ?? "high"}
                    />
                    <span className="text-xs font-medium text-red-700">
                      Échéance {task.dueDate}
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-slate-900">
                    {task.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {asset?.name} · {task.owner}
                  </p>
                </Link>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
