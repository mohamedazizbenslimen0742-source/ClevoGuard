import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/cn";

interface MetricCardProps {
  detail?: string;
  icon: LucideIcon;
  label: string;
  tone?: "neutral" | "critical" | "success" | "warning";
  trend?: ReactNode;
  value: ReactNode;
}

const toneClasses = {
  neutral: "bg-blue-50 text-blue-700",
  critical: "bg-red-50 text-red-700",
  success: "bg-emerald-50 text-emerald-700",
  warning: "bg-amber-50 text-amber-800",
};

export function MetricCard({
  detail,
  icon: Icon,
  label,
  tone = "neutral",
  trend,
  value,
}: MetricCardProps) {
  return (
    <Card className="group transition-[border-color,box-shadow] hover:border-slate-300 hover:shadow-sm">
      <CardContent className="pt-5 sm:pt-6">
        <div className="flex items-start justify-between gap-4">
          <div
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-lg",
              toneClasses[tone],
            )}
          >
            <Icon aria-hidden="true" className="size-[18px]" />
          </div>
          {trend ? <div className="text-xs font-semibold">{trend}</div> : null}
        </div>
        <p className="mt-5 text-2xl font-bold tracking-tight text-slate-950">
          {value}
        </p>
        <p className="mt-1 text-sm font-semibold text-slate-700">{label}</p>
        {detail ? (
          <p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
