import "server-only";

import type { AdminUserView, AuditEventView } from "@/domain/types";
import type { AuditCategory, UserStatus } from "@/generated/prisma/enums";
import { formatDateTimeFr } from "@/lib/format";
import { requirePermission } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";

const statusLabels: Record<UserStatus, string> = {
  ACTIVE: "Actif",
  INVITED: "Invitée",
  DISABLED: "Désactivé",
};

const categoryLabels: Record<AuditCategory, string> = {
  AUTH: "Authentification",
  SCAN: "Scan",
  VULNERABILITY: "Vulnérabilité",
  REMEDIATION: "Remédiation",
  REPORT: "Rapport",
  ADMINISTRATION: "Administration",
  SYSTEM: "Système",
};

/**
 * La projection est explicite : l'empreinte du mot de passe et les compteurs de
 * verrouillage ne quittent jamais la couche serveur.
 */
export async function listUsers(): Promise<AdminUserView[]> {
  const user = await requirePermission("administration:read");

  const records = await prisma.user.findMany({
    where: { organizationId: user.organizationId },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      lastSeenAt: true,
    },
  });

  return records.map((record) => ({
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    status: statusLabels[record.status],
    lastSeen: record.lastSeenAt
      ? formatDateTimeFr(record.lastSeenAt)
      : "Jamais",
  }));
}

export async function listAuditEvents(limit = 25): Promise<AuditEventView[]> {
  const user = await requirePermission("administration:read");

  const events = await prisma.auditEvent.findMany({
    where: { organizationId: user.organizationId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      actorLabel: true,
      label: true,
      category: true,
      createdAt: true,
    },
  });

  return events.map((event) => ({
    id: event.id,
    actor: event.actorLabel,
    action: event.label,
    category: categoryLabels[event.category],
    date: formatDateTimeFr(event.createdAt),
  }));
}
