import { Check, Circle, Clock3, Minus, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type Status =
  | "new"
  | "analysis"
  | "to_fix"
  | "in_progress"
  | "fixed"
  | "accepted"
  | "false_positive"
  | "healthy"
  | "inactive"
  | "completed"
  | "processing"
  | "failed"
  | "monitored"
  | "attention"
  | "offline";

const statusConfig = {
  new: {
    label: "Nouveau",
    icon: Circle,
    className: "bg-blue-50 text-blue-700 ring-blue-600/15",
  },
  analysis: {
    label: "À analyser",
    icon: Clock3,
    className: "bg-violet-50 text-violet-700 ring-violet-600/15",
  },
  to_fix: {
    label: "À corriger",
    icon: X,
    className: "bg-red-50 text-red-700 ring-red-600/15",
  },
  in_progress: {
    label: "En cours",
    icon: Clock3,
    className: "bg-amber-50 text-amber-800 ring-amber-600/20",
  },
  fixed: {
    label: "Corrigé",
    icon: Check,
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  },
  accepted: {
    label: "Risque accepté",
    icon: Minus,
    className: "bg-slate-100 text-slate-700 ring-slate-600/15",
  },
  false_positive: {
    label: "Faux positif",
    icon: Check,
    className: "bg-cyan-50 text-cyan-700 ring-cyan-600/15",
  },
  healthy: {
    label: "Sain",
    icon: Check,
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  },
  inactive: {
    label: "Inactif",
    icon: Minus,
    className: "bg-slate-100 text-slate-600 ring-slate-600/15",
  },
  completed: {
    label: "Terminé",
    icon: Check,
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  },
  processing: {
    label: "En cours",
    icon: Clock3,
    className: "bg-blue-50 text-blue-700 ring-blue-600/15",
  },
  failed: {
    label: "En erreur",
    icon: X,
    className: "bg-red-50 text-red-700 ring-red-600/15",
  },
  monitored: {
    label: "Surveillé",
    icon: Check,
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  },
  attention: {
    label: "À surveiller",
    icon: Clock3,
    className: "bg-amber-50 text-amber-800 ring-amber-600/20",
  },
  offline: {
    label: "Hors ligne",
    icon: Minus,
    className: "bg-slate-100 text-slate-600 ring-slate-600/15",
  },
} satisfies Record<
  Status,
  { className: string; icon: typeof Circle; label: string }
>;

interface StatusBadgeProps {
  className?: string;
  label?: string;
  status: Status;
}

export function StatusBadge({ className, label, status }: StatusBadgeProps) {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        config.className,
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3" strokeWidth={2.5} />
      {label ?? config.label}
    </span>
  );
}
