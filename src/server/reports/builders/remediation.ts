import {
  identificationSection,
  kindSubtitles,
  optionalDate,
  type ReportContext,
  type ReportTask,
} from "@/server/reports/builders/shared";
import {
  closingSections,
  reportKindLabels,
  severityLabels,
  type ReportSection,
  type ReportSnapshot,
  SNAPSHOT_VERSION,
} from "@/server/reports/snapshot";

/**
 * Rapport de remédiation.
 *
 * Il ne décrit pas des vulnérabilités mais des engagements : qui corrige, pour
 * quand, et où en est-on. Le retard est calculé par rapport à la date de
 * génération du rapport, et non à la date de lecture — un rapport gelé doit
 * conserver le retard qu'il constatait le jour où il a été produit.
 */

export interface RemediationReportInput {
  context: ReportContext;
  tasks: ReportTask[];
}

/** Statuts considérés comme clos : ils ne peuvent pas être « en retard ». */
const CLOSED_STATUSES = new Set(["Corrigé", "Risque accepté", "Faux positif"]);

export function buildRemediationReport({
  context,
  tasks,
}: RemediationReportInput): ReportSnapshot {
  const isOverdue = (task: ReportTask): boolean =>
    task.dueDate !== null &&
    task.dueDate.getTime() < context.generatedAt.getTime() &&
    !CLOSED_STATUSES.has(task.statusLabel);

  const overdue = tasks.filter(isOverdue);
  const closed = tasks.filter((task) => CLOSED_STATUSES.has(task.statusLabel));
  const open = tasks.filter((task) => !CLOSED_STATUSES.has(task.statusLabel));

  const completionRate =
    tasks.length === 0 ? 0 : Math.round((closed.length / tasks.length) * 100);

  /** Regroupement par statut, dans l'ordre où les statuts apparaissent. */
  const byStatus = new Map<string, ReportTask[]>();
  for (const task of tasks) {
    byStatus.set(task.statusLabel, [
      ...(byStatus.get(task.statusLabel) ?? []),
      task,
    ]);
  }

  const sections: ReportSection[] = [
    { kind: "heading", level: 1, text: "Identification" },
    identificationSection(context),

    { kind: "heading", level: 1, text: "Synthèse des actions" },
    {
      kind: "paragraph",
      text:
        tasks.length === 0
          ? "Aucune tâche de remédiation n’a été ouverte sur ce périmètre. " +
            "Les constats existants ne sont donc portés par personne : c’est " +
            "en soi le premier point à traiter."
          : `${tasks.length} tâche(s) de remédiation sont suivies sur ce périmètre. ` +
            `${closed.length} sont closes, ${open.length} restent ouvertes, ` +
            `dont ${overdue.length} au-delà de leur échéance.`,
    },
    {
      kind: "metrics",
      items: [
        { label: "Tâches suivies", value: String(tasks.length) },
        { label: "Tâches closes", value: String(closed.length) },
        { label: "Tâches ouvertes", value: String(open.length) },
        {
          label: "En retard",
          value: String(overdue.length),
          hint: "À la date de génération",
        },
        { label: "Avancement", value: `${completionRate} %` },
      ],
    },
  ];

  if (overdue.length > 0) {
    sections.push(
      { kind: "heading", level: 1, text: "Actions en retard" },
      {
        kind: "notice",
        tone: "warning",
        text:
          `${overdue.length} action(s) ont dépassé leur échéance sans être ` +
          "closes. Une échéance dépassée sans arbitrage équivaut à une " +
          "acceptation implicite du risque, qu’aucune décision ne couvre.",
      },
      {
        kind: "table",
        emptyLabel: "Aucune action en retard.",
        columns: [
          { label: "Sévérité", width: 13 },
          { label: "Action", width: 37 },
          { label: "Actif", width: 17 },
          { label: "Responsable", width: 18 },
          { label: "Échéance", width: 15 },
        ],
        rows: overdue.map((task) => ({
          severity: task.severity,
          cells: [
            severityLabels[task.severity],
            task.title,
            task.assetLabel,
            task.ownerLabel ?? "Non assignée",
            optionalDate(task.dueDate),
          ],
        })),
      },
    );
  }

  sections.push(
    { kind: "pageBreak" },
    { kind: "heading", level: 1, text: "Actions par statut" },
  );

  if (byStatus.size === 0) {
    sections.push({
      kind: "table",
      emptyLabel: "Aucune tâche de remédiation à présenter.",
      columns: [
        { label: "Action", width: 50 },
        { label: "Responsable", width: 25 },
        { label: "Échéance", width: 25 },
      ],
      rows: [],
    });
  }

  for (const [statusLabel, statusTasks] of byStatus) {
    sections.push(
      {
        kind: "heading",
        level: 2,
        text: `${statusLabel} (${statusTasks.length})`,
      },
      {
        kind: "table",
        emptyLabel: "Aucune action dans ce statut.",
        columns: [
          { label: "Sévérité", width: 12 },
          { label: "Action", width: 30 },
          { label: "Constat", width: 22 },
          { label: "Responsable", width: 15 },
          { label: "Priorité", width: 11 },
          { label: "Échéance", width: 10 },
        ],
        rows: statusTasks.map((task) => ({
          severity: task.severity,
          cells: [
            severityLabels[task.severity],
            task.title,
            task.findingTitle,
            task.ownerLabel ?? "Non assignée",
            task.priorityLabel,
            optionalDate(task.dueDate),
          ],
        })),
      },
    );
  }

  sections.push(
    { kind: "heading", level: 1, text: "Conclusion" },
    {
      kind: "paragraph",
      text:
        overdue.length > 0
          ? "La priorité immédiate est l’arbitrage des actions en retard : " +
            "les replanifier avec une échéance tenable, ou acter formellement " +
            "l’acceptation du risque. Laisser une échéance dépassée en l’état " +
            "revient à décider sans le dire."
          : open.length > 0
            ? "Aucune action n’est en retard. Le suivi consiste à maintenir les " +
              "échéances engagées et à confirmer chaque correction par un scan " +
              "de validation."
            : "Toutes les actions suivies sur ce périmètre sont closes. Leur " +
              "efficacité réelle reste à confirmer par un scan de validation.",
    },
    ...closingSections(false),
  );

  return {
    anonymised: context.anonymised,
    version: SNAPSHOT_VERSION,
    header: {
      assetLabel: context.assetLabel,
      authorLabel: context.authorLabel,
      generatedAtIso: context.generatedAt.toISOString(),
      kind: "REMEDIATION",
      organizationName: context.organizationName,
      scopeLabel: context.scopeLabel,
      subtitle: kindSubtitles.REMEDIATION,
      title: reportKindLabels.REMEDIATION,
    },
    sections,
  };
}
