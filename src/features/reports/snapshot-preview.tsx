"use client";

import { Sparkles, TriangleAlert } from "lucide-react";

import { SeverityBadge } from "@/components/ui/severity-badge";
import { toUiSeverity } from "@/server/mappers/enums";
import {
  severityLabels,
  type ReportSection,
  type ReportSnapshot,
} from "@/server/reports/snapshot";

/**
 * Aperçu d'un rapport avant génération.
 *
 * L'aperçu consomme exactement l'instantané qui sera imprimé, et non une
 * maquette bâtie séparément. Ce que l'utilisateur valide à l'écran est donc le
 * contenu réel du document : une divergence entre les deux serait invisible
 * jusqu'à l'ouverture du PDF.
 *
 * La mise en forme diffère volontairement — une page web n'est pas une page A4
 * — mais la matière est identique, section pour section.
 */

const severityDotColors: Record<string, string> = {
  CRITICAL: "bg-red-600",
  HIGH: "bg-orange-600",
  MEDIUM: "bg-amber-600",
  LOW: "bg-sky-700",
  INFO: "bg-slate-500",
};

function SectionView({ section }: { section: ReportSection }) {
  switch (section.kind) {
    case "pageBreak":
      return (
        <div aria-hidden="true" className="flex items-center gap-3 py-1">
          <div className="h-px flex-1 border-t border-dashed border-slate-300" />
          <span className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
            Saut de page
          </span>
          <div className="h-px flex-1 border-t border-dashed border-slate-300" />
        </div>
      );

    case "heading":
      return section.level === 1 ? (
        <h3 className="mt-2 border-b-2 border-cyan-600 pb-1 text-base font-semibold text-slate-900">
          {section.text}
        </h3>
      ) : (
        <h4 className="mt-1 text-sm font-semibold text-slate-800">
          {section.text}
        </h4>
      );

    case "paragraph":
      return <p className="text-sm leading-6 text-slate-700">{section.text}</p>;

    case "metrics":
      return (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {section.items.map((item) => (
            <div
              key={item.label}
              className="rounded-lg border-l-2 border-cyan-600 bg-slate-50 px-3 py-2"
            >
              <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                {item.label}
              </p>
              <p className="text-lg font-semibold text-slate-900">
                {item.value}
              </p>
              {item.hint === undefined ? null : (
                <p className="text-[11px] text-slate-500">{item.hint}</p>
              )}
            </div>
          ))}
        </div>
      );

    case "definitions":
      return (
        <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200">
          {section.items.map((entry) => (
            <div
              key={entry.term}
              className="grid grid-cols-[38%_1fr] gap-3 px-3 py-2"
            >
              <dt className="text-xs font-semibold text-slate-500">
                {entry.term}
              </dt>
              <dd className="min-w-0 text-xs break-words text-slate-800">
                {entry.value}
              </dd>
            </div>
          ))}
        </dl>
      );

    case "distribution": {
      const total = section.slices.reduce((sum, item) => sum + item.count, 0);

      return (
        <div>
          <p className="mb-2 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
            {section.title}
          </p>
          <div className="flex h-3.5 w-full overflow-hidden rounded-sm bg-slate-200">
            {section.slices
              .filter((slice) => slice.count > 0)
              .map((slice) => (
                <div
                  key={slice.severity}
                  className={severityDotColors[slice.severity]}
                  style={{ width: `${(slice.count / total) * 100}%` }}
                />
              ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {section.slices.map((slice) => (
              <li
                key={slice.severity}
                className="flex items-center gap-1.5 text-[11px] text-slate-600"
              >
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-xs ${severityDotColors[slice.severity]}`}
                />
                {severityLabels[slice.severity]} : {slice.count}
              </li>
            ))}
          </ul>
        </div>
      );
    }

    case "table":
      return (
        <div>
          {section.title === undefined ? null : (
            <p className="mb-1 text-xs text-slate-500 italic">
              {section.title}
            </p>
          )}
          {section.rows.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-500 italic">
              {section.emptyLabel}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[520px] border-collapse text-left">
                <thead className="bg-[#071a33] text-white">
                  <tr>
                    {section.columns.map((column) => (
                      <th
                        key={column.label}
                        className="px-2 py-1.5 text-[10px] font-semibold tracking-wide uppercase"
                        scope="col"
                      >
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.rows.map((row, index) => (
                    <tr
                      key={`${index}-${row.cells[0] ?? ""}`}
                      className="border-t border-slate-200 odd:bg-white even:bg-slate-50"
                    >
                      {section.columns.map((column, columnIndex) => (
                        <td
                          key={column.label}
                          className="px-2 py-1.5 text-[11px] text-slate-700"
                        >
                          {row.cells[columnIndex] ?? ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );

    case "finding":
      return (
        <div className="rounded-lg border-l-2 border-slate-300 bg-white pl-3">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={toUiSeverity(section.severity)} />
            <p className="text-sm font-semibold text-slate-900">
              {section.title}
            </p>
          </div>
          <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">
            {section.details.map((entry) => (
              <div key={entry.term}>
                <dt className="text-[10px] tracking-wide text-slate-500 uppercase">
                  {entry.term}
                </dt>
                <dd className="text-xs break-words text-slate-800">
                  {entry.value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-2 space-y-1.5">
            {section.paragraphs.map((entry) => (
              <div key={entry.term}>
                <p className="text-[10px] font-semibold tracking-wide text-cyan-700 uppercase">
                  {entry.term}
                </p>
                <p className="text-xs leading-5 text-slate-700">
                  {entry.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      );

    case "ai":
      return (
        <div
          className="rounded-lg border-l-2 border-violet-600 bg-violet-50 p-3"
          data-testid="preview-ai-section"
        >
          <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-widest text-violet-800 uppercase">
            <Sparkles aria-hidden="true" className="size-3" />
            Généré par IA
          </p>
          <p className="mt-1 text-xs font-semibold text-violet-900">
            {section.title}
          </p>
          {section.paragraphs.map((paragraph, index) => (
            <p key={index} className="mt-1 text-xs leading-5 text-slate-700">
              {paragraph}
            </p>
          ))}
          <p className="mt-1.5 text-[11px] text-violet-800 italic">
            Produit par {section.provider} —{" "}
            {section.humanValidated
              ? "relu et validé par un analyste."
              : "non relu par un analyste à ce jour."}
          </p>
        </div>
      );

    case "notice":
      return section.tone === "warning" ? (
        <div className="flex items-start gap-2 rounded-lg border-l-2 border-amber-500 bg-amber-50 p-3">
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 text-amber-700"
          />
          <p className="text-xs leading-5 text-amber-900">{section.text}</p>
        </div>
      ) : (
        <p className="rounded-lg border-l-2 border-slate-400 bg-slate-50 p-3 text-xs leading-5 text-slate-700">
          {section.text}
        </p>
      );
  }
}

export function SnapshotPreview({ snapshot }: { snapshot: ReportSnapshot }) {
  const generatedAt = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(snapshot.header.generatedAtIso));

  return (
    <div className="space-y-4" data-testid="report-preview">
      {/* Reproduction de la page de garde du document. */}
      <div className="rounded-xl bg-[#071a33] p-5 text-white">
        <p className="text-[10px] font-semibold tracking-[0.2em] text-cyan-300 uppercase">
          ClevoGuard · Diffusion restreinte
        </p>
        <div className="mt-3 h-0.5 w-16 bg-cyan-400" />
        <h2 className="mt-3 text-xl font-semibold">{snapshot.header.title}</h2>
        <p className="mt-1 text-sm text-slate-300">
          {snapshot.header.subtitle}
        </p>
        <p className="mt-3 text-xs text-slate-400">
          {snapshot.header.organizationName} · {snapshot.header.scopeLabel} ·{" "}
          {generatedAt} · {snapshot.header.authorLabel}
        </p>
        <p className="mt-1 text-xs font-semibold text-cyan-300">
          {snapshot.anonymised
            ? "Anonymisé — alias uniquement"
            : "Interne — noms d’actifs visibles"}
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        {snapshot.sections.map((section, index) => (
          <SectionView key={index} section={section} />
        ))}
      </div>
    </div>
  );
}
