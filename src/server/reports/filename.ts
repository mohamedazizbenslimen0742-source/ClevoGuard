import type { ReportKind } from "@/server/reports/snapshot";

/**
 * Fabrication d'un nom de fichier sûr.
 *
 * Le nom part de données saisies par un utilisateur (titre du rapport, nom
 * d'actif). Il finit dans un en-tête HTTP `Content-Disposition` et, du côté du
 * destinataire, dans un système de fichiers. Deux risques distincts, traités
 * séparément :
 *
 * - injection d'en-tête — un retour chariot terminerait l'en-tête et laisserait
 *   l'attaquant en écrire d'autres ;
 * - traversée de chemin — `..` ou un séparateur ferait écrire le fichier
 *   ailleurs que dans le dossier de téléchargement.
 *
 * L'approche retenue est une liste blanche : on ne retire pas les caractères
 * dangereux connus, on ne conserve que les caractères sûrs. Un caractère
 * inattendu est donc écarté par défaut plutôt que par oubli.
 */

const kindSlugs: Record<ReportKind, string> = {
  EXECUTIVE: "executif",
  TECHNICAL: "technique",
  REMEDIATION: "remediation",
  COMPARISON: "validation",
};

/** Longueur maximale d'un segment issu d'une saisie utilisateur. */
const MAX_SEGMENT_LENGTH = 48;

/**
 * Réduit un texte à un identifiant ASCII minuscule.
 *
 * Les accents sont décomposés puis leurs diacritiques retirés, de sorte que
 * « Rapport de validation — Août » donne `rapport-de-validation-aout` plutôt
 * qu'un nom amputé de ses lettres accentuées.
 */
export function slugify(value: string): string {
  const withoutDiacritics = value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

  return withoutDiacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SEGMENT_LENGTH)
    .replace(/-+$/g, "");
}

export interface ReportFileNameInput {
  /** Suffixe court distinguant deux rapports du même jour. */
  discriminator: string;
  generatedAt: Date;
  kind: ReportKind;
  scopeLabel: string | null;
}

/**
 * Nom de fichier d'un rapport, de la forme
 * `clevoguard-rapport-executif-vps-173-2026-08-05-a3f19c.pdf`.
 *
 * Le résultat ne contient que `[a-z0-9-]` et une unique extension `.pdf` : il
 * est sûr dans un en-tête HTTP comme sur un système de fichiers, sans
 * échappement supplémentaire.
 */
export function reportFileName({
  discriminator,
  generatedAt,
  kind,
  scopeLabel,
}: ReportFileNameInput): string {
  const date = generatedAt.toISOString().slice(0, 10);
  const scope = scopeLabel === null ? "" : slugify(scopeLabel);
  const suffix = slugify(discriminator).slice(0, 8) || "000000";

  const segments = [
    "clevoguard",
    "rapport",
    kindSlugs[kind],
    scope,
    date,
    suffix,
  ].filter((segment) => segment.length > 0);

  return `${segments.join("-")}.pdf`;
}

/**
 * Valeur d'en-tête `Content-Disposition`.
 *
 * Le nom produit par `reportFileName` est déjà purement ASCII ; `filename*` est
 * néanmoins émis afin que la valeur reste correcte si un nom accentué devait
 * être transmis un jour. L'entrée est revérifiée : cette fonction ne fait
 * confiance à aucun appelant.
 */
export function contentDisposition(fileName: string): string {
  const safe = fileName.replace(/[^a-zA-Z0-9._-]/g, "-");

  return `attachment; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}
