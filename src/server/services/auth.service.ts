import "server-only";

import { getServerEnv } from "@/config/server-env";
import {
  consumeDummyVerification,
  verifyPassword,
} from "@/server/auth/password";
import {
  loginOriginRateLimiter,
  loginRateLimiter,
} from "@/server/auth/rate-limit";
import {
  createSession,
  destroyCurrentSession,
  readRequestFingerprint,
} from "@/server/auth/session";
import { pseudonymize } from "@/server/auth/tokens";
import { prisma } from "@/server/db/prisma";
import {
  recordAnonymousAuditEvent,
  recordAuditEvent,
} from "@/server/services/audit.service";
import { loginSchema } from "@/server/validation/auth.schema";

/**
 * Message unique renvoyé pour toute tentative infructueuse.
 *
 * Compte inexistant, mot de passe erroné, compte désactivé ou verrouillé
 * produisent exactement la même réponse : rien ne permet de déduire l'existence
 * d'un compte. La vérification d'une empreinte factice sur le chemin « compte
 * inconnu » aligne également les temps de réponse.
 */
const GENERIC_FAILURE =
  "Identifiants invalides. Vérifiez votre adresse e-mail et votre mot de passe.";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

export interface LoginOutcome {
  message?: string;
  success: boolean;
}

export async function signIn(formData: {
  email: unknown;
  password: unknown;
}): Promise<LoginOutcome> {
  const parsed = loginSchema.safeParse(formData);

  if (!parsed.success) {
    return { success: false, message: GENERIC_FAILURE };
  }

  const { email, password } = parsed.data;
  const fingerprint = await readRequestFingerprint();
  const secret = getServerEnv().SESSION_SECRET;

  /*
   * Deux fenêtres complémentaires, car aucune ne suffit seule.
   *
   * La première combine l'origine et l'adresse visée : elle borne l'acharnement
   * sur un compte précis, sans permettre à un tiers de bloquer ce compte depuis
   * une autre origine.
   *
   * La seconde ne retient que l'origine. Sans elle, une attaque par
   * pulvérisation — un même mot de passe essayé sur de nombreux comptes —
   * ouvrirait un compteur neuf à chaque adresse e-mail et ne serait jamais
   * freinée.
   */
  const origin = fingerprint.ipHash ?? "inconnue";
  const rateKey = `${origin}:${pseudonymize(email, secret)}`;

  if (
    !loginOriginRateLimiter.check(origin).allowed ||
    !loginRateLimiter.check(rateKey).allowed
  ) {
    await recordAnonymousAuditEvent("Anonyme", {
      category: "AUTH",
      action: "auth.login.throttled",
      label: "Tentatives de connexion trop fréquentes",
    });

    return {
      success: false,
      message:
        "Trop de tentatives de connexion. Veuillez réessayer dans quelques minutes.",
    };
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    await consumeDummyVerification(password);
    await recordAnonymousAuditEvent("Anonyme", {
      category: "AUTH",
      action: "auth.login.failure",
      label: "Échec de connexion",
    });

    return { success: false, message: GENERIC_FAILURE };
  }

  const isLocked =
    user.lockedUntil !== null && user.lockedUntil.getTime() > Date.now();

  if (isLocked || user.status === "DISABLED") {
    await consumeDummyVerification(password);
    await recordAnonymousAuditEvent(user.name, {
      category: "AUTH",
      action: isLocked ? "auth.login.locked" : "auth.login.disabled",
      label: "Connexion refusée",
      organizationId: user.organizationId,
    });

    return { success: false, message: GENERIC_FAILURE };
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);

  if (!passwordMatches) {
    const failedLoginCount = user.failedLoginCount + 1;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount,
        lockedUntil:
          failedLoginCount >= MAX_FAILED_ATTEMPTS
            ? new Date(Date.now() + LOCK_DURATION_MS)
            : null,
      },
    });

    await recordAnonymousAuditEvent(user.name, {
      category: "AUTH",
      action: "auth.login.failure",
      label: "Échec de connexion",
      organizationId: user.organizationId,
      metadata: { failedLoginCount },
    });

    return { success: false, message: GENERIC_FAILURE };
  }

  const now = new Date();

  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginCount: 0,
      lockedUntil: null,
      lastLoginAt: now,
      lastSeenAt: now,
    },
  });

  await createSession(user.id);
  loginRateLimiter.reset(rateKey);

  await recordAuditEvent(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      organizationId: user.organizationId,
      organizationName: "",
    },
    {
      category: "AUTH",
      action: "auth.login.success",
      label: "Connexion réussie",
      organizationId: user.organizationId,
    },
  );

  return { success: true };
}

export async function signOut(): Promise<void> {
  const userId = await destroyCurrentSession();

  if (!userId) return;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      organizationId: true,
    },
  });

  if (!user) return;

  await recordAuditEvent(
    { ...user, organizationName: "" },
    {
      category: "AUTH",
      action: "auth.logout",
      label: "Déconnexion",
      organizationId: user.organizationId,
    },
  );
}
