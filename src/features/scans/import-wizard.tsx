"use client";

import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FileUp,
  LoaderCircle,
  LockKeyhole,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useToast } from "@/components/feedback/toast-provider";
import { PageHeader } from "@/components/layout/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import type {
  Asset,
  ImportAnalysisView,
  ImportResultView,
} from "@/domain/types";
import { cn } from "@/lib/cn";

const steps = [
  "Fichier",
  "Contexte",
  "Confidentialité",
  "Progression",
  "Résultats",
];

const DEMO_FILE_URL = "/demo/rapport-openvas-demonstration.xml";
const MAX_SIZE_MO = 50;

const severityLabels: Record<string, string> = {
  CRITICAL: "critiques",
  HIGH: "élevées",
  MEDIUM: "moyennes",
  LOW: "faibles",
  INFO: "informations",
};

const kindLabels: Record<string, string> = {
  HOST: "Adresse",
  HOSTNAME: "Nom d’hôte",
  DOMAIN: "Domaine",
  ASSET: "Actif",
  USER: "Identifiant",
};

/** Extrait le message d'erreur renvoyé par l'API, sans jamais l'inventer. */
async function readError(response: Response): Promise<string> {
  try {
    const payload: unknown = await response.json();

    if (
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string"
    ) {
      return payload.error;
    }
  } catch {
    // Réponse non structurée : on retombe sur un message générique.
  }

  return "L’opération a échoué. Veuillez réessayer.";
}

export function ImportWizard({ assets }: { assets: Asset[] }) {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [scanName, setScanName] = useState("");
  const [assetId, setAssetId] = useState(assets[0]?.id ?? "");
  const [scanType, setScanType] = useState<"INITIAL" | "VALIDATION">(
    "VALIDATION",
  );
  const [scanDate, setScanDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [notes, setNotes] = useState("");

  const [analysis, setAnalysis] = useState<ImportAnalysisView | null>(null);
  const [result, setResult] = useState<ImportResultView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const { notify } = useToast();

  async function loadDemoFile(): Promise<void> {
    setError(null);

    try {
      const response = await fetch(DEMO_FILE_URL);
      const blob = await response.blob();

      setFile(
        new File([blob], "rapport-openvas-demonstration.xml", {
          type: "text/xml",
        }),
      );
      setScanName("Import de démonstration OpenVAS");
      notify({
        title: "Fichier de démonstration prêt",
        description:
          "Un rapport fictif a été chargé et sera réellement analysé.",
        tone: "info",
      });
    } catch {
      setError("Le fichier de démonstration n’a pas pu être chargé.");
    }
  }

  /** Étape 2 → 3 : analyse réelle du fichier, sans aucune écriture en base. */
  async function analyse(): Promise<void> {
    if (!file) return;

    setBusy(true);
    setError(null);

    const body = new FormData();
    body.append("file", file);
    body.append(
      "context",
      JSON.stringify({ assetId, notes, scanDate, scanName, scanType }),
    );

    try {
      const response = await fetch("/api/scans/import/analyse", {
        body,
        method: "POST",
      });

      if (!response.ok) {
        setError(await readError(response));
        return;
      }

      setAnalysis((await response.json()) as ImportAnalysisView);
      setStep(3);
    } catch {
      setError("Le serveur n’a pas répondu pendant l’analyse du rapport.");
    } finally {
      setBusy(false);
    }
  }

  /** Étape 4 : insertion transactionnelle après confirmation explicite. */
  async function commit(): Promise<void> {
    if (!analysis) return;

    setBusy(true);
    setError(null);
    setProgress(20);

    try {
      const response = await fetch("/api/scans/import/commit", {
        body: JSON.stringify({ token: analysis.token }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });

      setProgress(80);

      if (!response.ok) {
        setError(await readError(response));
        setProgress(0);
        return;
      }

      setResult((await response.json()) as ImportResultView);
      setProgress(100);
      setStep(5);
      notify({
        title: "Import terminé",
        description: "Le rapport a été enregistré.",
        tone: "success",
      });
    } catch {
      setError("Le serveur n’a pas répondu pendant l’enregistrement.");
      setProgress(0);
    } finally {
      setBusy(false);
    }
  }

  function restart(): void {
    setStep(1);
    setFile(null);
    setAnalysis(null);
    setResult(null);
    setError(null);
    setProgress(0);
  }

  return (
    <div className="space-y-7">
      <PageHeader
        description="Chargez un export XML OpenVAS ou Greenbone. Le contenu est analysé puis anonymisé avant toute écriture."
        eyebrow="Import de rapport"
        title="Importer un scan OpenVAS"
      />

      <ol aria-label="Étapes de l’import" className="flex flex-wrap gap-2">
        {steps.map((label, index) => {
          const number = index + 1;
          const complete = number < step;
          const active = number === step;

          return (
            <li
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold",
                active && "border-blue-300 bg-blue-50 text-blue-800",
                complete && "border-emerald-200 bg-emerald-50 text-emerald-800",
                !active && !complete && "border-slate-200 text-slate-500",
              )}
              key={label}
            >
              <span
                className={cn(
                  "grid size-5 place-items-center rounded-full text-[10px]",
                  active && "bg-blue-600 text-white",
                  complete && "bg-emerald-600 text-white",
                  !active && !complete && "bg-slate-200 text-slate-600",
                )}
              >
                {complete ? <Check className="size-3" /> : number}
              </span>
              {label}
            </li>
          );
        })}
      </ol>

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
          <Button onClick={() => setError(null)} size="sm" variant="ghost">
            Fermer
          </Button>
        </div>
      ) : null}

      <Card>
        {step === 1 ? (
          <>
            <CardHeader>
              <CardTitle>1. Sélection du fichier</CardTitle>
              <CardDescription>
                Formats acceptés : XML OpenVAS/Greenbone · {MAX_SIZE_MO} Mo
                maximum. Le fichier est analysé sur le serveur et n’est jamais
                conservé.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className={cn(
                  "rounded-2xl border-2 border-dashed p-8 text-center sm:p-12",
                  file
                    ? "border-emerald-300 bg-emerald-50/50"
                    : "border-slate-300 bg-slate-50/60",
                )}
              >
                <div
                  className={cn(
                    "mx-auto grid size-12 place-items-center rounded-xl",
                    file
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-blue-50 text-blue-700",
                  )}
                >
                  {file ? (
                    <FileCheck2 aria-hidden="true" className="size-6" />
                  ) : (
                    <FileUp aria-hidden="true" className="size-6" />
                  )}
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-950">
                  {file?.name ?? "Déposez un rapport OpenVAS XML"}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                  {file
                    ? `${(file.size / 1024).toFixed(0)} Ko prêts à être analysés.`
                    : "Choisissez un fichier local ou utilisez notre rapport fictif pour parcourir l’expérience."}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <label className={buttonVariants({ variant: "secondary" })}>
                    <input
                      accept=".xml,text/xml,application/xml"
                      className="sr-only"
                      onChange={(event) => {
                        setFile(event.target.files?.[0] ?? null);
                        setError(null);
                      }}
                      type="file"
                    />
                    Choisir un fichier local
                  </label>
                  <Button
                    onClick={() => void loadDemoFile()}
                    variant="secondary"
                  >
                    Utiliser le fichier de démonstration
                  </Button>
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <Button disabled={!file} onClick={() => setStep(2)}>
                  Continuer vers le contexte
                  <ChevronRight aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </CardContent>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <CardHeader>
              <CardTitle>2. Contexte du scan</CardTitle>
              <CardDescription>
                Ces informations rattachent le rapport à un actif et déterminent
                son rôle dans les comparaisons.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    className="block text-sm font-semibold text-slate-800"
                    htmlFor="scan-name"
                  >
                    Nom du scan
                  </label>
                  <Input
                    id="scan-name"
                    onChange={(event) => setScanName(event.target.value)}
                    placeholder="Validation VPS-173 — août"
                    value={scanName}
                  />
                </div>
                <div className="space-y-2">
                  <label
                    className="block text-sm font-semibold text-slate-800"
                    htmlFor="scan-asset"
                  >
                    Actif ciblé
                  </label>
                  <Select
                    id="scan-asset"
                    onChange={(event) => setAssetId(event.target.value)}
                    value={assetId}
                  >
                    {assets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {asset.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <label
                    className="block text-sm font-semibold text-slate-800"
                    htmlFor="scan-type"
                  >
                    Type de scan
                  </label>
                  <Select
                    id="scan-type"
                    onChange={(event) =>
                      setScanType(
                        event.target.value === "INITIAL"
                          ? "INITIAL"
                          : "VALIDATION",
                      )
                    }
                    value={scanType}
                  >
                    <option value="INITIAL">Scan initial</option>
                    <option value="VALIDATION">Scan de validation</option>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label
                    className="block text-sm font-semibold text-slate-800"
                    htmlFor="scan-date"
                  >
                    Date du scan
                  </label>
                  <Input
                    id="scan-date"
                    onChange={(event) => setScanDate(event.target.value)}
                    type="date"
                    value={scanDate}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label
                  className="block text-sm font-semibold text-slate-800"
                  htmlFor="scan-notes"
                >
                  Notes (facultatif)
                </label>
                <Input
                  id="scan-notes"
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Contexte de la campagne, périmètre, remarques"
                  value={notes}
                />
              </div>
              <div className="flex flex-wrap justify-between gap-3">
                <Button onClick={() => setStep(1)} variant="secondary">
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  Retour
                </Button>
                <Button
                  disabled={!scanName.trim() || !assetId || busy}
                  onClick={() => void analyse()}
                >
                  {busy ? (
                    <>
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-4 animate-spin"
                      />
                      Analyse du rapport…
                    </>
                  ) : (
                    <>
                      Continuer vers la confidentialité
                      <ChevronRight aria-hidden="true" className="size-4" />
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </>
        ) : null}

        {step === 3 && analysis ? (
          <>
            <CardHeader>
              <CardTitle>3. Confidentialité et anonymisation</CardTitle>
              <CardDescription>
                {analysis.totalResults} résultat(s) lus,{" "}
                {analysis.importedCount} constat(s) retenus. Les identifiants
                ci-dessous ont été remplacés avant tout enregistrement.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3">
                <LockKeyhole
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-cyan-700"
                />
                <p className="text-sm leading-6 text-cyan-900">
                  Aucune adresse, aucun nom d’hôte et aucun identifiant réel ne
                  sera transmis à un modèle d’IA : seuls les alias figurent dans
                  les données conservées.
                </p>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Valeur d’origine</th>
                      <th className="px-4 py-3">Après anonymisation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analysis.aliases.length === 0 ? (
                      <tr>
                        <td className="px-4 py-4 text-slate-500" colSpan={3}>
                          Aucun identifiant sensible détecté dans ce rapport.
                        </td>
                      </tr>
                    ) : (
                      analysis.aliases.map((entry) => (
                        <tr key={entry.alias}>
                          <td className="px-4 py-3 text-slate-600">
                            {kindLabels[entry.kind] ?? entry.kind}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700">
                            {entry.original}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-emerald-700">
                            {entry.alias}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {analysis.warnings.length > 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <p className="text-sm font-semibold text-amber-900">
                    Avertissements d’analyse
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-900/85">
                    {analysis.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="flex flex-wrap justify-between gap-3">
                <Button onClick={() => setStep(2)} variant="secondary">
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  Retour
                </Button>
                <Button onClick={() => setStep(4)}>
                  Confirmer et préparer l’import
                  <ChevronRight aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </CardContent>
          </>
        ) : null}

        {step === 4 && analysis ? (
          <>
            <CardHeader>
              <CardTitle>4. Enregistrement</CardTitle>
              <CardDescription>
                Le scan et ses {analysis.importedCount} constat(s) sont insérés
                dans une transaction unique : en cas d’échec, rien n’est
                conservé.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <Progress label="Enregistrement du rapport" value={progress} />
              <div className="flex flex-wrap justify-between gap-3">
                <Button
                  disabled={busy}
                  onClick={() => setStep(3)}
                  variant="secondary"
                >
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  Retour
                </Button>
                <Button disabled={busy} onClick={() => void commit()}>
                  {busy ? (
                    <>
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-4 animate-spin"
                      />
                      Enregistrement…
                    </>
                  ) : (
                    <>
                      <ScanSearch aria-hidden="true" className="size-4" />
                      Démarrer l’import
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </>
        ) : null}

        {step === 5 && result ? (
          <>
            <CardHeader>
              <CardTitle>Import terminé</CardTitle>
              <CardDescription>
                Le rapport a été enregistré et les constats sont désormais
                consultables.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ["Constats importés", result.importedCount],
                  ["Nouveaux constats", result.newFindings],
                  ["Constats déjà connus", result.existingFindings],
                ].map(([label, value]) => (
                  <div
                    className="rounded-xl border border-slate-200 p-4"
                    key={String(label)}
                  >
                    <p className="text-xs font-semibold text-slate-500 uppercase">
                      {label}
                    </p>
                    <p className="mt-1 text-2xl font-bold text-slate-950">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              {analysis ? (
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold text-slate-500 uppercase">
                    Répartition par sévérité
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-700">
                    {Object.entries(analysis.severityCounts)
                      .filter(([, count]) => count > 0)
                      .map(([severity, count]) => (
                        <li key={severity}>
                          <span className="font-semibold">{count}</span>{" "}
                          {severityLabels[severity] ?? severity}
                        </li>
                      ))}
                  </ul>
                  {analysis.duplicateCount > 0 ? (
                    <p className="mt-3 text-sm text-slate-500">
                      {analysis.duplicateCount} doublon(s) ignoré(s) dans le
                      rapport.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  className={buttonVariants()}
                  href={`/scans/${result.scanId}`}
                >
                  <ShieldCheck aria-hidden="true" className="size-4" />
                  Ouvrir les résultats du scan
                </Link>
                <Button onClick={restart} variant="secondary">
                  Importer un autre rapport
                </Button>
              </div>
            </CardContent>
          </>
        ) : null}
      </Card>
    </div>
  );
}
