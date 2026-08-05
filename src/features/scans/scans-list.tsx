"use client";

import {
  AlertTriangle,
  FileUp,
  FilterX,
  ScanSearch,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants, Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import type { Asset, Scan, ScanStatus, ScanType } from "@/domain/types";
import { filterScans } from "@/features/scans/selectors";
import { cn } from "@/lib/cn";

const scanTypeLabels: Record<ScanType, string> = {
  initial: "Initial",
  validation: "Validation",
};

export function ScansList({
  assets,
  scans,
}: {
  assets: Asset[];
  scans: Scan[];
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ScanStatus | "all">("all");
  const [type, setType] = useState<ScanType | "all">("all");
  const filteredScans = useMemo(
    () => filterScans(scans, { query, status, type }),
    [query, scans, status, type],
  );
  const resetFilters = () => {
    setQuery("");
    setStatus("all");
    setType("all");
  };

  return (
    <div className="space-y-7">
      <PageHeader
        actions={
          <Link
            className={cn(buttonVariants(), "w-full sm:w-auto")}
            href="/scans/importer"
          >
            <FileUp aria-hidden="true" className="size-4" />
            Importer un scan
          </Link>
        }
        description="Suivez les imports OpenVAS simulés, leur qualité et leur progression dans un espace auditable."
        eyebrow="Acquisition"
        title="Scans"
      />

      <Card>
        <CardContent className="pt-5 sm:pt-6">
          <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_220px_220px_auto]">
            <label className="relative">
              <span className="sr-only">Rechercher un scan</span>
              <Search
                aria-hidden="true"
                className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              />
              <Input
                className="pl-9"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rechercher un scan"
                value={query}
              />
            </label>
            <label>
              <span className="sr-only">Filtrer les scans par statut</span>
              <Select
                onChange={(event) =>
                  setStatus(event.target.value as ScanStatus | "all")
                }
                value={status}
              >
                <option value="all">Tous les statuts</option>
                <option value="completed">Terminés</option>
                <option value="processing">En cours</option>
                <option value="failed">En erreur</option>
              </Select>
            </label>
            <label>
              <span className="sr-only">Filtrer par type de scan</span>
              <Select
                onChange={(event) =>
                  setType(event.target.value as ScanType | "all")
                }
                value={type}
              >
                <option value="all">Tous les types</option>
                <option value="initial">Scans initiaux</option>
                <option value="validation">Scans de validation</option>
              </Select>
            </label>
            <Button
              aria-label="Réinitialiser les filtres de scans"
              onClick={resetFilters}
              size="icon"
              variant="secondary"
            >
              <FilterX aria-hidden="true" className="size-4" />
            </Button>
          </div>
          <p aria-live="polite" className="mt-4 text-xs text-slate-500">
            {filteredScans.length} scan{filteredScans.length > 1 ? "s" : ""}{" "}
            affiché{filteredScans.length > 1 ? "s" : ""}
          </p>
        </CardContent>
      </Card>

      {filteredScans.length === 0 ? (
        <Card>
          <EmptyState
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={resetFilters} variant="secondary">
                  Effacer les filtres
                </Button>
                <Link className={buttonVariants()} href="/scans/importer">
                  Importer un scan
                </Link>
              </div>
            }
            description="Aucun scan ne correspond aux critères sélectionnés. Vous pouvez modifier les filtres ou simuler un nouvel import."
            icon={ScanSearch}
            title="Aucun scan trouvé"
          />
        </Card>
      ) : (
        <>
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-[0.06em] text-slate-500 uppercase">
                  <tr>
                    {[
                      "Scan",
                      "Actif",
                      "Type",
                      "Date du scan",
                      "Résultats",
                      "Progression",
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
                  {filteredScans.map((scan) => {
                    const asset = assets.find(({ id }) => id === scan.assetId);
                    return (
                      <tr className="hover:bg-slate-50/70" key={scan.id}>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {scan.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Importé par {scan.importedBy}
                          </p>
                        </td>
                        <td className="px-5 py-4 font-medium text-slate-700">
                          {asset?.name}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {scanTypeLabels[scan.type]}
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-600">
                          {scan.scanDate}
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-semibold text-slate-900">
                            {scan.findings}
                          </span>
                          {scan.criticalFindings > 0 ? (
                            <span className="ml-2 text-xs font-medium text-red-700">
                              {scan.criticalFindings} critiques
                            </span>
                          ) : null}
                        </td>
                        <td className="w-36 px-5 py-4">
                          <div className="flex items-center gap-2">
                            <Progress
                              className="flex-1"
                              label={`Progression de ${scan.name}`}
                              value={scan.progress}
                            />
                            <span className="w-8 text-right text-xs text-slate-500 tabular-nums">
                              {scan.progress}%
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={scan.status} />
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Link
                            className={buttonVariants({
                              size: "sm",
                              variant: "secondary",
                            })}
                            href={`/scans/${scan.id}`}
                          >
                            Voir
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-4 md:hidden">
            {filteredScans.map((scan) => {
              const asset = assets.find(({ id }) => id === scan.assetId);
              return (
                <Card key={scan.id}>
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-semibold text-slate-950">
                          {scan.name}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                          {asset?.name} · {scanTypeLabels[scan.type]}
                        </p>
                      </div>
                      <StatusBadge status={scan.status} />
                    </div>
                    {scan.status === "failed" ? (
                      <div className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700">
                        <AlertTriangle aria-hidden="true" className="size-4" />
                        Import interrompu
                      </div>
                    ) : (
                      <div className="mt-4">
                        <div className="mb-2 flex justify-between text-xs text-slate-500">
                          <span>{scan.findings} résultats</span>
                          <span>{scan.progress}%</span>
                        </div>
                        <Progress
                          label={`Progression de ${scan.name}`}
                          value={scan.progress}
                        />
                      </div>
                    )}
                    <div className="mt-5 flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        {scan.scanDate}
                      </span>
                      <Link
                        className={buttonVariants({
                          size: "sm",
                          variant: "secondary",
                        })}
                        href={`/scans/${scan.id}`}
                      >
                        Voir le détail
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
