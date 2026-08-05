import "server-only";

import { getServerEnv } from "@/config/server-env";
import type { PrismaClient } from "@/generated/prisma/client";
import type { AnonymizationKind } from "@/generated/prisma/enums";
import { lookupDigest, seal } from "@/server/anonymization/cipher";
import {
  detectSensitiveValues,
  replaceDetections,
} from "@/server/anonymization/detect";

/**
 * Anonymisation déterministe, à portée d'organisation.
 *
 * Garanties :
 *   - une même valeur d'origine produit toujours le même alias, y compris
 *     entre deux imports séparés dans le temps ;
 *   - deux valeurs distinctes ne partagent jamais un alias, l'unicité étant
 *     garantie par une contrainte en base et non par le seul code ;
 *   - la valeur d'origine n'est jamais stockée en clair : seuls une empreinte
 *     HMAC de recherche et un chiffré AES-256-GCM sont conservés.
 */

/** Accepte aussi bien le client Prisma que le client de transaction. */
type MappingClient = Pick<PrismaClient, "anonymizationMapping">;

const prefixes: Record<AnonymizationKind, string> = {
  HOST: "HOST",
  HOSTNAME: "HOSTNAME",
  DOMAIN: "DOMAIN",
  ASSET: "ASSET",
  USER: "USER",
};

const MAX_ALLOCATION_ATTEMPTS = 5;

export interface AliasPreviewEntry {
  alias: string;
  kind: AnonymizationKind;
  original: string;
}

export interface Anonymizer {
  /** Alias d'une valeur dont le type est connu (hôte, nom d'hôte, actif…). */
  alias: (kind: AnonymizationKind, value: string) => Promise<string>;
  /** Remplace dans un texte libre toute occurrence sensible détectée. */
  anonymizeText: (text: string | null) => Promise<string | null>;
  /**
   * Correspondances établies pendant cette session d'anonymisation, destinées
   * à l'aperçu présenté avant insertion.
   */
  preview: () => AliasPreviewEntry[];
}

export function createAnonymizer(
  organizationId: string,
  client: MappingClient,
): Anonymizer {
  const secret = getServerEnv().ANONYMIZATION_SECRET;
  // Cache local : une même adresse revient des dizaines de fois dans un
  // rapport, il serait inutile de réinterroger la base à chaque occurrence.
  const cache = new Map<string, string>();
  const established = new Map<string, AliasPreviewEntry>();

  async function findExisting(
    kind: AnonymizationKind,
    digest: string,
  ): Promise<string | null> {
    const existing = await client.anonymizationMapping.findUnique({
      where: {
        organizationId_kind_originalValueHmac: {
          organizationId,
          kind,
          originalValueHmac: digest,
        },
      },
      select: { alias: true },
    });

    return existing?.alias ?? null;
  }

  async function allocate(
    kind: AnonymizationKind,
    value: string,
  ): Promise<string> {
    const digest = lookupDigest(secret, value);
    const existing = await findExisting(kind, digest);

    if (existing !== null) return existing;

    const sealed = seal(secret, value);

    for (let attempt = 0; attempt < MAX_ALLOCATION_ATTEMPTS; attempt += 1) {
      const used = await client.anonymizationMapping.count({
        where: { organizationId, kind },
      });
      const next = String(used + 1 + attempt).padStart(3, "0");

      try {
        const created = await client.anonymizationMapping.create({
          data: {
            organizationId,
            kind,
            originalValueHmac: digest,
            originalValueCipher: sealed.cipher,
            originalValueIv: sealed.iv,
            originalValueTag: sealed.tag,
            alias: `${prefixes[kind]}-${next}`,
          },
          select: { alias: true },
        });

        return created.alias;
      } catch {
        // Deux imports concurrents peuvent viser le même numéro : la contrainte
        // d'unicité tranche, et la tentative suivante prend le numéro d'après.
        const raced = await findExisting(kind, digest);

        if (raced !== null) return raced;
      }
    }

    throw new Error(
      "Impossible d'attribuer un alias d'anonymisation après plusieurs tentatives.",
    );
  }

  async function alias(
    kind: AnonymizationKind,
    value: string,
  ): Promise<string> {
    const trimmed = value.trim();
    const key = `${kind}:${trimmed.toLowerCase()}`;
    const cached = cache.get(key);

    if (cached !== undefined) return cached;

    const allocated = await allocate(kind, trimmed);

    cache.set(key, allocated);
    established.set(key, { alias: allocated, kind, original: trimmed });

    return allocated;
  }

  return {
    alias,
    async anonymizeText(text) {
      if (text === null) return null;

      const detections = detectSensitiveValues(text);

      if (detections.length === 0) return text;

      return replaceDetections(text, detections, (detection) =>
        alias(detection.kind, detection.value),
      );
    },
    preview() {
      return [...established.values()].sort((left, right) =>
        left.alias.localeCompare(right.alias, "fr"),
      );
    },
  };
}
