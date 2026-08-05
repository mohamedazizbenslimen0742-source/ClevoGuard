"use client";

import { ErrorState } from "@/components/ui/error-state";

export default function WorkspaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorState
      description="La page n’a pas pu être affichée. Vos données locales ne sont pas affectées."
      onRetry={reset}
      title="Une erreur est survenue"
    />
  );
}
