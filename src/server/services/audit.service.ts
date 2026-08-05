import "server-only";

import type { AuthenticatedUser } from "@/domain/types";
import type { PrismaClient } from "@/generated/prisma/client";
import type { AuditCategory } from "@/generated/prisma/enums";
import { readRequestFingerprint } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";

/**
 * Accepte aussi bien le client Prisma que le client de transaction, afin qu'un
 * événement d'audit puisse être écrit dans la même transaction que la mutation
 * qu'il décrit.
 */
type AuditWriter = Pick<PrismaClient, "auditEvent">;

export interface AuditInput {
  action: string;
  category: AuditCategory;
  label: string;
  metadata?: Record<string, string | number | boolean | null>;
  organizationId?: string | null;
  targetId?: string | null;
  targetType?: string | null;
}

/**
 * Journalise une action authentifiée.
 *
 * Ne jamais transmettre ici de contenu de rapport importé, d'adresse IP brute,
 * de nom d'hôte interne ni de secret : `metadata` est réservé à des libellés
 * courts et à des identifiants internes.
 */
export async function recordAuditEvent(
  actor: AuthenticatedUser | null,
  input: AuditInput,
  client: AuditWriter = prisma,
): Promise<void> {
  const fingerprint = await readRequestFingerprint();

  await client.auditEvent.create({
    data: {
      actorId: actor?.id ?? null,
      actorLabel: actor?.name ?? "Système",
      organizationId: input.organizationId ?? actor?.organizationId ?? null,
      category: input.category,
      action: input.action,
      label: input.label,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      ipHash: fingerprint.ipHash,
      metadata: input.metadata ?? undefined,
    },
  });
}

/**
 * Variante utilisable lorsque l'acteur n'est pas encore résolu, par exemple sur
 * une tentative de connexion échouée.
 */
export async function recordAnonymousAuditEvent(
  actorLabel: string,
  input: AuditInput,
): Promise<void> {
  const fingerprint = await readRequestFingerprint();

  await prisma.auditEvent.create({
    data: {
      actorLabel,
      organizationId: input.organizationId ?? null,
      category: input.category,
      action: input.action,
      label: input.label,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      ipHash: fingerprint.ipHash,
      metadata: input.metadata ?? undefined,
    },
  });
}
