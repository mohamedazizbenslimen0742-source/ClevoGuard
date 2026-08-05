"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

interface ErrorStateProps {
  className?: string;
  description?: string;
  onRetry?: () => void;
  title?: string;
}

export function ErrorState({
  className,
  description = "Une erreur inattendue empêche l’affichage de cette section.",
  onRetry,
  title = "Impossible de charger le contenu",
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-red-200 bg-red-50/60 px-6 py-10 text-center",
        className,
      )}
      role="alert"
    >
      <div className="mx-auto grid size-12 place-items-center rounded-xl bg-white text-red-600 shadow-sm ring-1 ring-red-100">
        <TriangleAlert aria-hidden="true" className="size-6" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-slate-950">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
        {description}
      </p>
      {onRetry ? (
        <Button className="mt-6" onClick={onRetry} variant="secondary">
          <RotateCcw aria-hidden="true" className="size-4" />
          Réessayer
        </Button>
      ) : null}
    </div>
  );
}
