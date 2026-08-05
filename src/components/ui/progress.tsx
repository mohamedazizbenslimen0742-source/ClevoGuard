import { cn } from "@/lib/cn";

interface ProgressProps {
  className?: string;
  label: string;
  value: number;
}

export function Progress({ className, label, value }: ProgressProps) {
  const normalized = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div
      aria-label={`${label} : ${normalized} %`}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={normalized}
      className={cn("h-2 overflow-hidden rounded-full bg-slate-100", className)}
      role="progressbar"
    >
      <div
        className="h-full rounded-full bg-blue-600 transition-[width] duration-500"
        style={{ width: `${normalized}%` }}
      />
    </div>
  );
}
