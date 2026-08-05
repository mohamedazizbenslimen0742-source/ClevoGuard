import Image from "next/image";

import { cn } from "@/lib/cn";

interface LogoProps {
  className?: string;
  compact?: boolean;
  inverse?: boolean;
}

export function Logo({
  className,
  compact = false,
  inverse = false,
}: LogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Image
        alt=""
        aria-hidden="true"
        className="size-9 shrink-0"
        height={36}
        priority
        src="/brand/clevoguard-mark.svg"
        width={36}
      />
      {!compact ? (
        <div className="min-w-0">
          <p
            className={cn(
              "truncate text-[15px] font-bold tracking-[-0.02em]",
              inverse ? "text-white" : "text-slate-950",
            )}
          >
            Clevo
            <span className={inverse ? "text-cyan-300" : "text-blue-600"}>
              Guard
            </span>
          </p>
          <p
            className={cn(
              "mt-0.5 truncate text-[9px] font-medium tracking-[0.16em] uppercase",
              inverse ? "text-slate-400" : "text-slate-500",
            )}
          >
            Vulnerability management
          </p>
        </div>
      ) : null}
    </div>
  );
}
