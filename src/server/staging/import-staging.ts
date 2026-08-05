import "server-only";

import { randomBytes } from "node:crypto";

/**
 * Entrepôt temporaire des imports en attente de confirmation.
 *
 * L'assistant affiche l'aperçu d'anonymisation avant l'insertion : les
 * constats normalisés doivent donc survivre entre les deux appels. Seules les
 * données **déjà anonymisées** transitent ici ; le fichier XML d'origine n'est
 * ni conservé, ni écrit sur disque, ni journalisé.
 *
 * Limite assumée : l'état réside en mémoire de processus. Un redémarrage du
 * serveur ou un déploiement multi-instances invalide les brouillons, ce qui se
 * traduit par une invitation à recharger le fichier. Les persister reviendrait
 * à stocker durablement un rapport importé, ce que la Phase 4 exclut.
 */
const TTL_MS = 15 * 60 * 1000;
const MAX_ENTRIES = 32;

interface StagedEntry<T> {
  expiresAt: number;
  ownerId: string;
  payload: T;
}

const entries = new Map<string, StagedEntry<unknown>>();

function evictExpired(now: number): void {
  for (const [token, entry] of entries) {
    if (entry.expiresAt <= now) entries.delete(token);
  }
}

export function stageImport<T>(ownerId: string, payload: T): string {
  const now = Date.now();
  evictExpired(now);

  // Borne dure : un utilisateur ne peut pas saturer la mémoire en enchaînant
  // les analyses sans jamais confirmer.
  while (entries.size >= MAX_ENTRIES) {
    const oldest = [...entries.entries()].sort(
      (left, right) => left[1].expiresAt - right[1].expiresAt,
    )[0];

    if (!oldest) break;
    entries.delete(oldest[0]);
  }

  const token = randomBytes(24).toString("base64url");

  entries.set(token, { expiresAt: now + TTL_MS, ownerId, payload });

  return token;
}

/**
 * Récupère un brouillon. Le jeton seul ne suffit pas : le brouillon est lié à
 * son auteur, ce qui empêche un autre compte de confirmer un import préparé
 * par quelqu'un d'autre.
 */
export function readStagedImport<T>(token: string, ownerId: string): T | null {
  const now = Date.now();
  evictExpired(now);

  const entry = entries.get(token);

  if (!entry) return null;
  if (entry.ownerId !== ownerId) return null;

  return entry.payload as T;
}

export function discardStagedImport(token: string): void {
  entries.delete(token);
}
