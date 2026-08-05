"use client";

import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ClipboardCopy,
  LoaderCircle,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { useToast } from "@/components/feedback/toast-provider";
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
import type { AiAnalysisView, Vulnerability } from "@/domain/types";

/**
 * Assistant encadré.
 *
 * Il n'existe volontairement aucune zone de saisie libre : l'analyste choisit
 * un constat et une action parmi sept. Le contexte transmis au modèle est
 * construit côté serveur, ce qui rend impossible toute tentative d'orienter le
 * modèle depuis le navigateur.
 */

const actions = [
  {
    description: "Reformuler le constat pour une audience non technique.",
    label: "Expliquer simplement",
    value: "SIMPLE_EXPLANATION",
  },
  {
    description: "Détailler le mécanisme et les conditions d’exposition.",
    label: "Analyse technique",
    value: "TECHNICAL_EXPLANATION",
  },
  {
    description: "Évaluer les conséquences métier selon la criticité.",
    label: "Estimer l’impact métier",
    value: "BUSINESS_IMPACT",
  },
  {
    description: "Obtenir des étapes de correction vérifiables.",
    label: "Proposer une remédiation",
    value: "REMEDIATION_STEPS",
  },
  {
    description: "Croiser sévérité, criticité et état de traitement.",
    label: "Estimer la priorité",
    value: "PRIORITY_ESTIMATE",
  },
  {
    description: "Rédiger une synthèse destinée à la direction.",
    label: "Générer un résumé exécutif",
    value: "EXECUTIVE_SUMMARY",
  },
  {
    description: "Séquencer les corrections dans le temps.",
    label: "Construire un plan de remédiation",
    value: "REMEDIATION_PLAN",
  },
] as const;

type ActionValue = (typeof actions)[number]["value"];

const priorityLabels: Record<string, string> = {
  URGENT: "Urgente",
  HIGH: "Haute",
  NORMAL: "Normale",
  LOW: "Basse",
};

function Section({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section>
      <h3 className="text-xs font-semibold tracking-[0.1em] text-slate-500 uppercase">
        {title}
      </h3>
      <div className="mt-2 text-sm leading-6 text-slate-700">{children}</div>
    </section>
  );
}

export function ControlledAssistant({
  vulnerabilities,
}: {
  vulnerabilities: Vulnerability[];
}) {
  const [findingId, setFindingId] = useState(vulnerabilities[0]?.id ?? "");
  const [analysis, setAnalysis] = useState<AiAnalysisView | null>(null);
  const [pending, setPending] = useState<ActionValue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { notify } = useToast();

  const selected = vulnerabilities.find(({ id }) => id === findingId) ?? null;

  async function runAction(action: ActionValue): Promise<void> {
    if (!findingId) return;

    setPending(action);
    setError(null);

    try {
      const response = await fetch("/api/ai/analyse", {
        body: JSON.stringify({ action, findingId }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });

      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "L’analyse a échoué. Veuillez réessayer.";

        setError(message);
        return;
      }

      setAnalysis((await response.json()) as AiAnalysisView);
    } catch {
      setError("Le serveur n’a pas répondu pendant la génération.");
    } finally {
      setPending(null);
    }
  }

  async function copyAnalysis(): Promise<void> {
    if (!analysis) return;

    const { content } = analysis;
    const text = [
      content.summary,
      "",
      content.technicalExplanation,
      "",
      content.riskExplanation,
      "",
      content.businessImpact,
      "",
      ...content.remediationSteps.map((step, index) => `${index + 1}. ${step}`),
    ].join("\n");

    await navigator.clipboard.writeText(text);
    notify({
      title: "Analyse copiée",
      description: "Le contenu a été placé dans le presse-papiers.",
      tone: "success",
    });
  }

  return (
    <div className="space-y-7">
      <PageHeader
        description="Sept actions prédéfinies, exécutées sur des données anonymisées. Aucune saisie libre n’est transmise au modèle."
        eyebrow="Analyse assistée"
        title="Assistant IA"
      />

      <Card>
        <CardHeader>
          <CardTitle>Constat analysé</CardTitle>
          <CardDescription>
            Les identifiants réels sont remplacés par des alias avant tout envoi
            au modèle.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-800">
              Vulnérabilité
            </span>
            <Select
              onChange={(event) => {
                setFindingId(event.target.value);
                setAnalysis(null);
                setError(null);
              }}
              value={findingId}
            >
              {vulnerabilities.slice(0, 50).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </Select>
          </label>

          {selected ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <SeverityBadge severity={selected.severity} />
              <span className="text-sm font-semibold text-slate-800">
                {selected.title}
              </span>
              <span className="font-mono text-xs text-slate-500">
                {selected.port}/{selected.protocol.toLowerCase()}
              </span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Actions disponibles</CardTitle>
          <CardDescription>
            Chaque action envoie un contexte structuré et minimal, construit sur
            le serveur. Avec un modèle exécuté localement, comptez une à deux
            minutes par analyse.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {actions.map((action) => (
            <button
              className="rounded-xl border border-slate-200 p-4 text-left transition outline-none hover:border-blue-200 hover:bg-blue-50/40 focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={pending !== null || !findingId}
              key={action.value}
              onClick={() => void runAction(action.value)}
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                {pending === action.value ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                  />
                ) : (
                  <BrainCircuit aria-hidden="true" className="size-4" />
                )}
                {action.label}
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">
                {action.description}
              </span>
            </button>
          ))}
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

      {analysis === null ? (
        <Card>
          <EmptyState
            description="Choisissez une action ci-dessus pour produire une analyse. Le résultat devra toujours être validé par un analyste."
            icon={BrainCircuit}
            title="Aucune analyse générée"
          />
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{analysis.actionLabel}</CardTitle>
              <CardDescription className="mt-1">
                Priorité recommandée :{" "}
                <strong>
                  {priorityLabels[analysis.content.priority] ??
                    analysis.content.priority}
                </strong>{" "}
                · confiance déclarée{" "}
                {Math.round(analysis.content.confidence * 100)} %
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800"
                data-testid="ai-badge"
              >
                <BrainCircuit aria-hidden="true" className="size-3.5" />
                Généré par IA
              </span>
              <Button
                onClick={() => void copyAnalysis()}
                size="sm"
                variant="secondary"
              >
                <ClipboardCopy aria-hidden="true" className="size-4" />
                Copier
              </Button>
              <Button
                disabled={pending !== null}
                onClick={() => void runAction(analysis.action as ActionValue)}
                size="sm"
                variant="secondary"
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                Régénérer
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <p className="text-xs text-slate-500">
              Fournisseur <strong>{analysis.provider}</strong> · modèle{" "}
              <strong>{analysis.model}</strong> · généré le{" "}
              {new Date(analysis.generatedAt).toLocaleString("fr-FR")}
            </p>

            {analysis.warning !== null ? (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                <AlertTriangle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-amber-700"
                />
                <p className="text-sm leading-6 text-amber-900">
                  {analysis.warning}
                </p>
              </div>
            ) : null}

            <Section title="Résumé">{analysis.content.summary}</Section>
            <Section title="Explication technique">
              {analysis.content.technicalExplanation}
            </Section>
            <Section title="Analyse du risque">
              {analysis.content.riskExplanation}
            </Section>
            <Section title="Impact métier">
              {analysis.content.businessImpact}
            </Section>

            <Section title="Étapes de remédiation">
              <ol className="list-decimal space-y-1 pl-5">
                {analysis.content.remediationSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </Section>

            {analysis.content.assumptions.length > 0 ? (
              <Section title="Hypothèses">
                <ul className="list-disc space-y-1 pl-5">
                  {analysis.content.assumptions.map((assumption) => (
                    <li key={assumption}>{assumption}</li>
                  ))}
                </ul>
              </Section>
            ) : null}

            <div
              className="flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3"
              data-testid="human-validation-warning"
            >
              <ShieldAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-orange-700"
              />
              <p className="text-sm leading-6 text-orange-900">
                Cette analyse est générée automatiquement et doit être validée
                par un analyste avant toute décision ou application. Aucune
                commande proposée ne doit être exécutée sans vérification.
              </p>
            </div>

            <p className="flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2 aria-hidden="true" className="size-3.5" />
              Contexte transmis anonymisé : seuls des alias ont été envoyés au
              modèle.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
