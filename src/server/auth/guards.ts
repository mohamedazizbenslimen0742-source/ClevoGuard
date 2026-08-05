import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import type { AuthenticatedUser } from "@/domain/types";
import { hasPermission, type Permission } from "@/server/auth/roles";
import { resolveCurrentUser } from "@/server/auth/session";
import { forbidden, unauthenticated } from "@/server/errors";

/**
 * `cache` déduplique la résolution de session sur la durée d'un rendu : la mise
 * en page, la page et les services appelés peuvent tous demander l'utilisateur
 * courant sans multiplier les requêtes SQL.
 */
export const getCurrentUser = cache(
  async (): Promise<AuthenticatedUser | null> => resolveCurrentUser(),
);

/**
 * Contrôle d'accès faisant autorité. Le proxy de périphérie ne réalise qu'une
 * vérification de présence de cookie pour l'expérience utilisateur ; c'est ici,
 * côté Node avec accès à la base, que l'identité est réellement établie.
 */
export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (!user) redirect("/connexion");

  return user;
}

export function assertPermission(
  user: AuthenticatedUser,
  permission: Permission,
): void {
  if (!hasPermission(user.role, permission)) {
    throw forbidden();
  }
}

/** Exige une session valide disposant de la permission demandée. */
export async function requirePermission(
  permission: Permission,
): Promise<AuthenticatedUser> {
  const user = await requireUser();
  assertPermission(user, permission);

  return user;
}

/**
 * Équivalent de `requirePermission` destiné aux Route Handlers.
 *
 * Une page redirige vers l'écran de connexion ; une API doit répondre 401 ou
 * 403. Les deux chemins partagent la même source de vérité — la session relue
 * en base — mais diffèrent par la façon dont l'échec est signalé.
 */
export async function requireApiPermission(
  permission: Permission,
): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (!user) throw unauthenticated();

  assertPermission(user, permission);

  return user;
}

/**
 * Variante non bloquante : permet à une page de masquer une action sans
 * provoquer d'erreur. L'autorisation reste vérifiée à l'exécution de l'action.
 */
export async function canCurrentUser(permission: Permission): Promise<boolean> {
  const user = await getCurrentUser();

  return user !== null && hasPermission(user.role, permission);
}
