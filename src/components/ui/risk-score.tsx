import { cn } from "@/lib/cn";

interface RiskScoreProps {
  className?: string;
  score: number | null;
  size?: "sm" | "md" | "lg";
}

function getRiskLevel(score: number) {
  if (score >= 80)
    return {
      label: "critique",
      color: "text-red-600",
      stroke: "stroke-red-500",
    };
  if (score >= 60)
    return {
      label: "élevé",
      color: "text-orange-600",
      stroke: "stroke-orange-500",
    };
  if (score >= 35)
    return {
      label: "modéré",
      color: "text-amber-700",
      stroke: "stroke-amber-500",
    };
  return {
    label: "faible",
    color: "text-emerald-700",
    stroke: "stroke-emerald-500",
  };
}

export function RiskScore({ className, score, size = "md" }: RiskScoreProps) {
  const dimensions = { sm: "size-14", md: "size-20", lg: "size-28" }[size];

  if (score === null) {
    return (
      <div
        aria-label="Score de risque indisponible"
        className={cn(
          "grid place-items-center rounded-full border-[6px] border-slate-100 bg-white font-semibold text-slate-400",
          dimensions,
          className,
        )}
      >
        —
      </div>
    );
  }

  const normalizedScore = Math.max(0, Math.min(100, Math.round(score)));
  const level = getRiskLevel(normalizedScore);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (normalizedScore / 100) * circumference;

  return (
    <div
      aria-label={`Score de risque : ${normalizedScore} sur 100, ${level.label}`}
      className={cn("relative grid place-items-center", dimensions, className)}
      role="img"
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 -rotate-90"
        viewBox="0 0 100 100"
      >
        <circle
          className="fill-none stroke-slate-100"
          cx="50"
          cy="50"
          r={radius}
          strokeWidth="8"
        />
        <circle
          className={cn(
            "fill-none transition-[stroke-dashoffset] duration-500",
            level.stroke,
          )}
          cx="50"
          cy="50"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          strokeWidth="8"
        />
      </svg>
      <span
        className={cn("relative text-xl font-bold tabular-nums", level.color)}
      >
        {normalizedScore}
      </span>
    </div>
  );
}
