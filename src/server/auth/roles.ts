import { UserRole } from "@/generated/prisma/enums";

/**
 * Matrice d'autorisation. Elle est volontairement explicite plutôt que
 * hiérarchique : ajouter un rôle oblige à déclarer chacune de ses permissions,
 * ce qui évite les élargissements de droits involontaires.
 *
 * Cette matrice est la référence utilisée côté serveur. Le rôle provient
 * toujours de la base de données, jamais d'une entrée navigateur.
 */
export type Permission =
  | "asset:read"
  | "scan:read"
  | "scan:import"
  | "scan:delete"
  | "vulnerability:read"
  | "remediation:read"
  | "remediation:write"
  | "comparison:read"
  | "report:read"
  | "report:generate"
  | "ai:read"
  | "ai:generate"
  | "administration:read"
  | "administration:write";

const READ_ONLY: readonly Permission[] = [
  "asset:read",
  "scan:read",
  "vulnerability:read",
  "remediation:read",
  "comparison:read",
  "report:read",
  "ai:read",
];

const ANALYST_PERMISSIONS: readonly Permission[] = [
  ...READ_ONLY,
  "scan:import",
  "remediation:write",
  "report:generate",
  "ai:generate",
];

const permissionsByRole = {
  ADMIN: [
    ...ANALYST_PERMISSIONS,
    "scan:delete",
    "administration:read",
    "administration:write",
  ],
  ANALYST: ANALYST_PERMISSIONS,
  VIEWER: READ_ONLY,
} satisfies Record<UserRole, readonly Permission[]>;

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return permissionsByRole[role].includes(permission);
}

export function permissionsFor(role: UserRole): readonly Permission[] {
  return permissionsByRole[role];
}

const roleLabels = {
  ADMIN: "Administrateur",
  ANALYST: "Analyste",
  VIEWER: "Lecteur",
} satisfies Record<UserRole, string>;

export function roleLabel(role: UserRole): string {
  return roleLabels[role];
}
