"use client";

import { Boxes, ExternalLink, FilterX, Search, Server } from "lucide-react";
import { useMemo, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Drawer } from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { RiskScore } from "@/components/ui/risk-score";
import { Select } from "@/components/ui/select";
import { SeverityBadge } from "@/components/ui/severity-badge";
import { StatusBadge } from "@/components/ui/status-badge";
import type {
  Asset,
  AssetCriticality,
  AssetStatus,
  Vulnerability,
} from "@/domain/types";
import { filterAssets } from "@/features/assets/selectors";

const criticalityLabels: Record<AssetCriticality, string> = {
  critical: "Critique",
  high: "Haute",
  medium: "Moyenne",
  low: "Faible",
};

function AssetDetail({
  asset,
  vulnerabilities,
}: {
  asset: Asset;
  vulnerabilities: Vulnerability[];
}) {
  const findings = vulnerabilities
    .filter(({ assetId, status }) => assetId === asset.id && status !== "fixed")
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between rounded-2xl bg-slate-50 p-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.12em] text-slate-500 uppercase">
            Identifiant anonymisé
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-800">
            {asset.alias} · {asset.ipAlias}
          </p>
        </div>
        <RiskScore score={asset.riskScore} size="sm" />
      </div>

      <dl className="grid gap-4 sm:grid-cols-2">
        {[
          ["Environnement", asset.environment],
          ["Système", asset.os],
          ["Propriétaire", asset.owner],
          ["Dernier scan", asset.lastScan],
        ].map(([label, value]) => (
          <div className="rounded-xl border border-slate-200 p-4" key={label}>
            <dt className="text-xs font-medium text-slate-500">{label}</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div>
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold text-slate-800">
            Exposition globale
          </span>
          <span className="font-bold text-slate-900">
            {asset.riskScore}/100
          </span>
        </div>
        <Progress
          label={`Exposition de ${asset.name}`}
          value={asset.riskScore}
        />
      </div>

      <section>
        <h3 className="text-sm font-semibold text-slate-950">
          Services observés
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {asset.services.map((service) => (
            <span
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-700"
              key={service}
            >
              {service}
            </span>
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-slate-950">
          Vulnérabilités prioritaires
        </h3>
        <div className="mt-3 space-y-2">
          {findings.map((finding) => (
            <a
              className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition outline-none hover:border-blue-200 hover:bg-blue-50/40 focus-visible:ring-2 focus-visible:ring-cyan-500"
              href={`/vulnerabilites/${finding.id}`}
              key={finding.id}
            >
              <SeverityBadge severity={finding.severity} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">
                {finding.title}
              </span>
              <ExternalLink
                aria-hidden="true"
                className="size-4 text-slate-400"
              />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AssetsExplorer({
  assets,
  initialAssetId,
  vulnerabilities,
}: {
  assets: Asset[];
  initialAssetId?: string;
  vulnerabilities: Vulnerability[];
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<AssetStatus | "all">("all");
  const [criticality, setCriticality] = useState<AssetCriticality | "all">(
    "all",
  );
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(
    assets.find(({ id }) => id === initialAssetId) ?? null,
  );

  const filteredAssets = useMemo(
    () => filterAssets(assets, { query, status, criticality }),
    [assets, criticality, query, status],
  );
  const resetFilters = () => {
    setQuery("");
    setStatus("all");
    setCriticality("all");
  };

  return (
    <div className="space-y-7">
      <PageHeader
        description="Inventaire priorisé des systèmes couverts par le programme de gestion des vulnérabilités."
        eyebrow="Surface d’attaque"
        title="Actifs"
      />

      <Card>
        <CardContent className="pt-5 sm:pt-6">
          <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_220px_220px_auto]">
            <label className="relative block">
              <span className="sr-only">Rechercher un actif</span>
              <Search
                aria-hidden="true"
                className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              />
              <Input
                className="pl-9"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rechercher un actif"
                value={query}
              />
            </label>
            <label>
              <span className="sr-only">Filtrer par statut</span>
              <Select
                onChange={(event) =>
                  setStatus(event.target.value as AssetStatus | "all")
                }
                value={status}
              >
                <option value="all">Tous les statuts</option>
                <option value="monitored">Surveillés</option>
                <option value="attention">À surveiller</option>
                <option value="offline">Hors ligne</option>
              </Select>
            </label>
            <label>
              <span className="sr-only">Filtrer par criticité</span>
              <Select
                onChange={(event) =>
                  setCriticality(event.target.value as AssetCriticality | "all")
                }
                value={criticality}
              >
                <option value="all">Toutes les criticités</option>
                <option value="critical">Critique</option>
                <option value="high">Haute</option>
                <option value="medium">Moyenne</option>
                <option value="low">Faible</option>
              </Select>
            </label>
            <Button
              aria-label="Réinitialiser les filtres d’actifs"
              onClick={resetFilters}
              size="icon"
              variant="secondary"
            >
              <FilterX aria-hidden="true" className="size-4" />
            </Button>
          </div>
          <p aria-live="polite" className="mt-4 text-xs text-slate-500">
            {filteredAssets.length} actif{filteredAssets.length > 1 ? "s" : ""}{" "}
            affiché{filteredAssets.length > 1 ? "s" : ""}
          </p>
        </CardContent>
      </Card>

      {filteredAssets.length === 0 ? (
        <Card>
          <EmptyState
            action={
              <Button onClick={resetFilters} variant="secondary">
                Effacer les filtres
              </Button>
            }
            description="Aucun actif ne correspond à cette recherche. Modifiez les filtres pour retrouver un système."
            icon={Boxes}
            title="Aucun actif trouvé"
          />
        </Card>
      ) : (
        <>
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-[0.06em] text-slate-500 uppercase">
                  <tr>
                    {[
                      "Actif",
                      "Environnement",
                      "Système",
                      "Criticité",
                      "Dernier scan",
                      "Risque",
                      "Statut",
                      "",
                    ].map((label) => (
                      <th className="px-5 py-3.5" key={label}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAssets.map((asset) => (
                    <tr
                      className="transition hover:bg-slate-50/70"
                      key={asset.id}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="grid size-9 place-items-center rounded-lg bg-blue-50 text-blue-700">
                            <Server
                              aria-hidden="true"
                              className="size-[18px]"
                            />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {asset.name}
                            </p>
                            <p className="mt-0.5 font-mono text-xs text-slate-500">
                              {asset.alias}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {asset.environment}
                      </td>
                      <td className="max-w-48 px-5 py-4 text-slate-600">
                        {asset.os}
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-medium text-slate-700">
                          {criticalityLabels[asset.criticality]}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600">
                        {asset.lastScan}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 tabular-nums">
                            {asset.riskScore}
                          </span>
                          <span className="text-xs text-slate-500">/100</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={asset.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button
                          aria-label={`Voir ${asset.name}`}
                          onClick={() => setSelectedAsset(asset)}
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

          <div className="grid gap-4 md:hidden">
            {filteredAssets.map((asset) => (
              <Card key={asset.id}>
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
                        <Server aria-hidden="true" className="size-5" />
                      </div>
                      <div>
                        <h2 className="font-semibold text-slate-950">
                          {asset.name}
                        </h2>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">
                          {asset.alias}
                        </p>
                      </div>
                    </div>
                    <RiskScore score={asset.riskScore} size="sm" />
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-slate-500">Environnement</p>
                      <p className="mt-1 font-semibold text-slate-800">
                        {asset.environment}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Criticité</p>
                      <p className="mt-1 font-semibold text-slate-800">
                        {criticalityLabels[asset.criticality]}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between">
                    <StatusBadge status={asset.status} />
                    <Button
                      aria-label={`Voir ${asset.name}`}
                      onClick={() => setSelectedAsset(asset)}
                      size="sm"
                      variant="secondary"
                    >
                      Voir le détail
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <Drawer
        description={`${selectedAsset?.alias ?? ""} · ${selectedAsset?.environment ?? ""}`}
        onOpenChange={(open) => {
          if (!open) setSelectedAsset(null);
        }}
        open={selectedAsset !== null}
        title={
          selectedAsset
            ? `Détail de ${selectedAsset.name}`
            : "Détail de l’actif"
        }
      >
        {selectedAsset ? (
          <AssetDetail
            asset={selectedAsset}
            vulnerabilities={vulnerabilities}
          />
        ) : null}
      </Drawer>
    </div>
  );
}
