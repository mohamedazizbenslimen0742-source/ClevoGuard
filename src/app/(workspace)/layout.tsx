import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/server/auth/guards";

/**
 * Point de contrôle de l'espace de travail : toute page enfant n'est rendue
 * qu'après résolution d'une session valide côté serveur. Chaque service
 * revérifie ensuite la permission requise, de sorte qu'une page oubliée ne
 * puisse pas exposer de données.
 */
export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireUser();

  return <AppShell user={user}>{children}</AppShell>;
}
