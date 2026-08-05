import { describe, expect, it } from "vitest";

import { hasPermission, permissionsFor } from "@/server/auth/roles";

describe("matrice d’autorisation", () => {
  it("réserve l’administration au seul rôle ADMIN", () => {
    expect(hasPermission("ADMIN", "administration:read")).toBe(true);
    expect(hasPermission("ADMIN", "administration:write")).toBe(true);
    expect(hasPermission("ANALYST", "administration:read")).toBe(false);
    expect(hasPermission("VIEWER", "administration:read")).toBe(false);
  });

  it("réserve la suppression de scan au rôle ADMIN", () => {
    expect(hasPermission("ADMIN", "scan:delete")).toBe(true);
    expect(hasPermission("ANALYST", "scan:delete")).toBe(false);
    expect(hasPermission("VIEWER", "scan:delete")).toBe(false);
  });

  it("autorise l’analyste à travailler sans lui ouvrir l’administration", () => {
    expect(hasPermission("ANALYST", "remediation:write")).toBe(true);
    expect(hasPermission("ANALYST", "scan:import")).toBe(true);
    expect(hasPermission("ANALYST", "ai:generate")).toBe(true);
    expect(hasPermission("ANALYST", "administration:write")).toBe(false);
  });

  it("n’accorde au lecteur aucune permission d’écriture", () => {
    const writePermissions = permissionsFor("VIEWER").filter(
      (permission) =>
        permission.endsWith(":write") ||
        permission.endsWith(":delete") ||
        permission.endsWith(":import") ||
        permission.endsWith(":generate"),
    );

    expect(writePermissions).toEqual([]);
  });

  it("accorde à l’administrateur toutes les permissions de l’analyste", () => {
    for (const permission of permissionsFor("ANALYST")) {
      expect(hasPermission("ADMIN", permission)).toBe(true);
    }
  });

  it("accorde à l’analyste toutes les permissions du lecteur", () => {
    for (const permission of permissionsFor("VIEWER")) {
      expect(hasPermission("ANALYST", permission)).toBe(true);
    }
  });
});
