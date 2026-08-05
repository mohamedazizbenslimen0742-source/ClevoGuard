/**
 * Catalogue fermé d'avertissements d'analyse.
 *
 * Les avertissements sont générés à partir de ce catalogue et jamais construits
 * par concaténation d'un contenu de rapport : un message ne peut donc pas
 * divulguer une adresse, un nom d'hôte ou un extrait du fichier importé. Seuls
 * des compteurs sont interpolés.
 */
export type ParseWarningCode =
  | "MISSING_NVT_OID"
  | "MISSING_TITLE"
  | "MISSING_HOST"
  | "MISSING_PORT"
  | "MISSING_SEVERITY"
  | "MISSING_CVE"
  | "INVALID_SEVERITY"
  | "INVALID_DATE"
  | "DUPLICATE_IN_REPORT"
  | "MULTIPLE_HOSTS"
  | "RESULT_SKIPPED";

const templates: Record<ParseWarningCode, (count: number) => string> = {
  MISSING_NVT_OID: (n) =>
    `${n} résultat(s) sans identifiant NVT : un identifiant de repli a été dérivé du titre.`,
  MISSING_TITLE: (n) => `${n} résultat(s) sans intitulé exploitable.`,
  MISSING_HOST: (n) => `${n} résultat(s) sans hôte associé.`,
  MISSING_PORT: (n) =>
    `${n} résultat(s) sans port déclaré : la valeur « general » a été retenue.`,
  MISSING_SEVERITY: (n) =>
    `${n} résultat(s) sans score de sévérité : la sévérité a été déduite du niveau de menace.`,
  MISSING_CVE: (n) => `${n} résultat(s) sans CVE associé.`,
  INVALID_SEVERITY: (n) =>
    `${n} résultat(s) avec un score de sévérité hors plage : valeur ignorée.`,
  INVALID_DATE: (n) =>
    `${n} date(s) de scan illisible(s) : la date saisie manuellement a été utilisée.`,
  DUPLICATE_IN_REPORT: (n) =>
    `${n} doublon(s) détecté(s) dans le rapport : seule la première occurrence a été retenue.`,
  MULTIPLE_HOSTS: (n) =>
    `${n} hôtes distincts détectés : tous les constats ont été rattachés à l'actif sélectionné.`,
  RESULT_SKIPPED: (n) =>
    `${n} résultat(s) inexploitable(s) ont été ignorés sans interrompre l'import.`,
};

/** Compteur d'avertissements, agrégé par code. */
export class WarningCollector {
  private readonly counts = new Map<ParseWarningCode, number>();

  add(code: ParseWarningCode, increment = 1): void {
    this.counts.set(code, (this.counts.get(code) ?? 0) + increment);
  }

  count(code: ParseWarningCode): number {
    return this.counts.get(code) ?? 0;
  }

  /** Messages prêts à être stockés dans `Scan.parseWarnings`. */
  toMessages(): string[] {
    return [...this.counts.entries()]
      .filter(([, count]) => count > 0)
      .map(([code, count]) => templates[code](count));
  }
}
