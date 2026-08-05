import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { getServerEnv } from "@/config/server-env";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Instance unique de Prisma Client. En développement, Next.js recharge les
 * modules à chaque modification : conserver l'instance sur `globalThis` évite
 * d'épuiser le pool de connexions PostgreSQL.
 */
function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: getServerEnv().DATABASE_URL,
  });

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

const globalForPrisma = globalThis as typeof globalThis & {
  clevoguardPrisma?: PrismaClient;
};

export const prisma: PrismaClient =
  globalForPrisma.clevoguardPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.clevoguardPrisma = prisma;
}
