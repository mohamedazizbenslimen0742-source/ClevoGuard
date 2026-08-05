import "server-only";

import { cookies, headers } from "next/headers";

import { getServerEnv } from "@/config/server-env";
import type { AuthenticatedUser } from "@/domain/types";
import { SESSION_COOKIE_NAME } from "@/lib/session-cookie";
import {
  createOpaqueToken,
  hashToken,
  pseudonymize,
} from "@/server/auth/tokens";
import { prisma } from "@/server/db/prisma";

export { SESSION_COOKIE_NAME };

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

/**
 * `lastUsedAt` n'est rafraîchi qu'au-delà de cet intervalle : sans ce seuil,
 * chaque rendu de page déclencherait une écriture inutile.
 */
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

export interface RequestFingerprint {
  ipHash: string | null;
  userAgentHash: string | null;
}

/**
 * Empreintes pseudonymisées de la requête. L'adresse IP et l'agent utilisateur
 * ne sont jamais stockés en clair : seul un HMAC tronqué est conservé, ce qui
 * permet de corréler des tentatives sans constituer un journal identifiant.
 */
export async function readRequestFingerprint(): Promise<RequestFingerprint> {
  const secret = getServerEnv().SESSION_SECRET;
  const headerBag = await headers();

  const forwardedFor = headerBag.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim() ?? null;
  const userAgent = headerBag.get("user-agent");

  return {
    ipHash: ip ? pseudonymize(ip, secret) : null,
    userAgentHash: userAgent ? pseudonymize(userAgent, secret) : null,
  };
}

/**
 * Ouvre une session et dépose le cookie correspondant. À n'appeler que depuis
 * une Server Action ou un Route Handler : Next.js interdit l'écriture de
 * cookies pendant le rendu d'un composant serveur.
 */
export async function createSession(userId: string): Promise<void> {
  const token = createOpaqueToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const fingerprint = await readRequestFingerprint();

  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt,
      ipHash: fingerprint.ipHash,
      userAgentHash: fingerprint.userAgentHash,
    },
  });

  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

/**
 * Résout l'utilisateur courant à partir du cookie de session.
 *
 * Le rôle est relu en base à chaque requête : aucune information d'autorisation
 * ne transite par le navigateur, et une révocation ou un changement de rôle
 * prend effet immédiatement.
 */
export async function resolveCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { organization: true } } },
  });

  if (!session) return null;
  if (session.revokedAt !== null) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (session.user.status === "DISABLED") return null;

  if (Date.now() - session.lastUsedAt.getTime() > TOUCH_INTERVAL_MS) {
    const now = new Date();
    await prisma.session.update({
      where: { id: session.id },
      data: { lastUsedAt: now },
    });
    await prisma.user.update({
      where: { id: session.userId },
      data: { lastSeenAt: now },
    });
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    organizationId: session.user.organizationId,
    organizationName: session.user.organization.name,
  };
}

/**
 * Révoque la session courante et efface le cookie. Renvoie l'identifiant de
 * l'utilisateur concerné afin que l'appelant puisse journaliser la
 * déconnexion.
 */
export async function destroyCurrentSession(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  cookieStore.delete(SESSION_COOKIE_NAME);

  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, revokedAt: true },
  });

  if (!session || session.revokedAt !== null) return null;

  await prisma.session.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });

  return session.userId;
}

/** Ferme toutes les sessions actives d'un utilisateur. */
export async function revokeAllSessions(userId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
