import {
  AlertCircle,
  Circle,
  CircleAlert,
  Info,
  ShieldAlert,
} from "lucide-react";

import { cn } from "@/lib/cn";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

const severityConfig = {
  critical: {
    label: "Critique",
    icon: ShieldAlert,
    className: "border-red-200 bg-red-50 text-red-700",
  },
  high: {
    label: "Élevée",
    icon: CircleAlert,
    className: "border-orange-200 bg-orange-50 text-orange-700",
  },
  medium: {
    label: "Moyenne",
    icon: AlertCircle,
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  low: {
    label: "Faible",
    icon: Circle,
    className: "border-sky-200 bg-sky-50 text-sky-700",
  },
  info: {
    label: "Information",
    icon: Info,
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
} satisfies Record<
  Severity,
  { className: string; icon: typeof Info; label: string }
>;

interface SeverityBadgeProps {
  className?: string;
  severity: Severity;
}

export function SeverityBadge({ className, severity }: SeverityBadgeProps) {
  const config = severityConfig[severity];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
        config.className,
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {config.label}
    </span>
  );
}
