import type { Priority } from "@/domain/types";
import { cn } from "@/lib/cn";

const config = {
  urgent: {
    label: "Urgente",
    className: "bg-red-50 text-red-700 ring-red-600/15",
  },
  high: {
    label: "Haute",
    className: "bg-orange-50 text-orange-700 ring-orange-600/15",
  },
  normal: {
    label: "Normale",
    className: "bg-blue-50 text-blue-700 ring-blue-600/15",
  },
  low: {
    label: "Basse",
    className: "bg-slate-100 text-slate-600 ring-slate-600/15",
  },
} satisfies Record<Priority, { className: string; label: string }>;

export function PriorityBadge({ priority }: { priority: Priority }) {
  const item = config[priority];
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        item.className,
      )}
    >
      {item.label}
    </span>
  );
}
