/**
 * Limiteur de débit à fenêtre glissante, en mémoire de processus.
 *
 * Limite assumée : l'état n'est pas partagé entre instances. Sur un
 * déploiement multi-instances il faudra le remplacer par un stockage commun
 * (Redis ou table dédiée). Pour le périmètre de la Phase 3 — exécution locale
 * mono-instance — cette implémentation évite d'ajouter une dépendance.
 *
 * Le verrouillage progressif du compte, lui, est persisté en base
 * (`User.failedLoginCount` / `User.lockedUntil`) et survit donc au redémarrage.
 */
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export interface RateLimiterOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimiter {
  check: (key: string, now?: number) => RateLimitResult;
  reset: (key: string) => void;
}

export function createRateLimiter({
  limit,
  windowMs,
}: RateLimiterOptions): RateLimiter {
  const hits = new Map<string, number[]>();

  function prune(now: number): void {
    for (const [key, timestamps] of hits) {
      const kept = timestamps.filter((at) => now - at < windowMs);
      if (kept.length === 0) hits.delete(key);
      else hits.set(key, kept);
    }
  }

  return {
    check(key, now = Date.now()) {
      // Purge opportuniste : évite une croissance non bornée de la Map sans
      // nécessiter de minuterie de fond.
      prune(now);

      const timestamps = (hits.get(key) ?? []).filter(
        (at) => now - at < windowMs,
      );

      if (timestamps.length >= limit) {
        const oldest = timestamps[0] ?? now;
        hits.set(key, timestamps);

        return {
          allowed: false,
          remaining: 0,
          retryAfterMs: Math.max(0, windowMs - (now - oldest)),
        };
      }

      timestamps.push(now);
      hits.set(key, timestamps);

      return {
        allowed: true,
        remaining: Math.max(0, limit - timestamps.length),
        retryAfterMs: 0,
      };
    },
    reset(key) {
      hits.delete(key);
    },
  };
}

/**
 * Fenêtre appliquée aux tentatives de connexion : 10 essais par tranche de
 * 5 minutes et par couple (adresse IP pseudonymisée, adresse e-mail).
 *
 * Cette limite protège un compte donné depuis une origine donnée. Elle ne
 * suffit pas à elle seule : voir `loginOriginRateLimiter`.
 */
export const loginRateLimiter = createRateLimiter({
  limit: 10,
  windowMs: 5 * 60 * 1000,
});

/**
 * Seconde fenêtre, appliquée à l'origine seule.
 *
 * La limite par couple laisse intacte l'attaque par pulvérisation : essayer un
 * même mot de passe sur de nombreux comptes. Chaque adresse e-mail ouvrant son
 * propre compteur, la limite par couple ne se déclenche jamais dans ce cas.
 * Ce second compteur borne le volume total issu d'une même origine, quel que
 * soit le nombre d'adresses visées.
 *
 * Le plafond est plus élevé afin de ne pas gêner un poste partagé, où
 * plusieurs personnes se connectent légitimement derrière la même adresse.
 */
export const loginOriginRateLimiter = createRateLimiter({
  limit: 60,
  windowMs: 5 * 60 * 1000,
});
