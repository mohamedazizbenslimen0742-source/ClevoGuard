import { createHash, createHmac, randomBytes } from "node:crypto";

const TOKEN_BYTES = 32;

/**
 * Jeton de session opaque. Aucune information n'y est encodée : la source de
 * vérité reste la table `Session`, ce qui rend impossible toute falsification
 * de rôle côté navigateur et permet une révocation immédiate.
 */
export function createOpaqueToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** Condensé stocké en base à la place du jeton transmis au navigateur. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Pseudonymisation stable d'une valeur corrélable (adresse IP, agent
 * utilisateur). Le poivre empêche toute attaque par dictionnaire sur les
 * journaux, qui ne doivent jamais contenir la valeur d'origine.
 */
export function pseudonymize(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("hex").slice(0, 32);
}
