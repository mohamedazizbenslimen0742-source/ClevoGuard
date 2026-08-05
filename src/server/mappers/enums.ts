import type { Severity } from "@/components/ui/severity-badge";
import type {
  AssetCriticality,
  AssetStatus,
  ComparisonFinding,
  Priority,
  RemediationStatusValue,
  ScanStatus,
  ScanType,
} from "@/domain/types";
import type {
  AssetCriticality as DbAssetCriticality,
  AssetStatus as DbAssetStatus,
  ComparisonOutcome as DbComparisonOutcome,
  Priority as DbPriority,
  RemediationStatus as DbRemediationStatus,
  ScanStatus as DbScanStatus,
  ScanType as DbScanType,
  Severity as DbSeverity,
} from "@/generated/prisma/enums";

/**
 * Passerelle entre les énumérations PostgreSQL (SCREAMING_SNAKE) et les unions
 * déjà utilisées par les composants d'interface. Conserver deux vocabulaires
 * évite de réécrire les badges et leurs tests, tout en gardant en base des
 * valeurs lisibles dans les requêtes SQL.
 */

const severityToUi = {
  CRITICAL: "critical",
  HIGH: "high",
  MEDIUM: "medium",
  LOW: "low",
  INFO: "info",
} satisfies Record<DbSeverity, Severity>;

export function toUiSeverity(value: DbSeverity): Severity {
  return severityToUi[value];
}

const criticalityToUi = {
  CRITICAL: "critical",
  HIGH: "high",
  MEDIUM: "medium",
  LOW: "low",
} satisfies Record<DbAssetCriticality, AssetCriticality>;

export function toUiCriticality(value: DbAssetCriticality): AssetCriticality {
  return criticalityToUi[value];
}

const assetStatusToUi = {
  MONITORED: "monitored",
  ATTENTION: "attention",
  OFFLINE: "offline",
} satisfies Record<DbAssetStatus, AssetStatus>;

export function toUiAssetStatus(value: DbAssetStatus): AssetStatus {
  return assetStatusToUi[value];
}

/**
 * `PENDING` est présenté comme « en cours » : du point de vue de l'analyste, un
 * import en attente de traitement et un import en cours se lisent de la même
 * façon, et le badge n'expose que trois états.
 */
const scanStatusToUi = {
  PENDING: "processing",
  PROCESSING: "processing",
  COMPLETED: "completed",
  FAILED: "failed",
} satisfies Record<DbScanStatus, ScanStatus>;

export function toUiScanStatus(value: DbScanStatus): ScanStatus {
  return scanStatusToUi[value];
}

const scanTypeToUi = {
  INITIAL: "initial",
  VALIDATION: "validation",
} satisfies Record<DbScanType, ScanType>;

export function toUiScanType(value: DbScanType): ScanType {
  return scanTypeToUi[value];
}

const priorityToUi = {
  URGENT: "urgent",
  HIGH: "high",
  NORMAL: "normal",
  LOW: "low",
} satisfies Record<DbPriority, Priority>;

export function toUiPriority(value: DbPriority): Priority {
  return priorityToUi[value];
}

const priorityFromUi = {
  urgent: "URGENT",
  high: "HIGH",
  normal: "NORMAL",
  low: "LOW",
} satisfies Record<Priority, DbPriority>;

export function toDbPriority(value: Priority): DbPriority {
  return priorityFromUi[value];
}

const remediationStatusToUi = {
  NEW: "new",
  ANALYSIS: "analysis",
  TO_FIX: "to_fix",
  IN_PROGRESS: "in_progress",
  FIXED: "fixed",
  ACCEPTED: "accepted",
  FALSE_POSITIVE: "false_positive",
} satisfies Record<DbRemediationStatus, RemediationStatusValue>;

export function toUiRemediationStatus(
  value: DbRemediationStatus,
): RemediationStatusValue {
  return remediationStatusToUi[value];
}

const remediationStatusFromUi = {
  new: "NEW",
  analysis: "ANALYSIS",
  to_fix: "TO_FIX",
  in_progress: "IN_PROGRESS",
  fixed: "FIXED",
  accepted: "ACCEPTED",
  false_positive: "FALSE_POSITIVE",
} satisfies Record<RemediationStatusValue, DbRemediationStatus>;

export function toDbRemediationStatus(
  value: RemediationStatusValue,
): DbRemediationStatus {
  return remediationStatusFromUi[value];
}

const outcomeToUi = {
  FIXED: "fixed",
  PERSISTENT: "persistent",
  NEW: "new",
} satisfies Record<DbComparisonOutcome, ComparisonFinding["outcome"]>;

export function toUiOutcome(
  value: DbComparisonOutcome,
): ComparisonFinding["outcome"] {
  return outcomeToUi[value];
}

/**
 * Un constat est « ouvert » tant qu'il n'a pas été corrigé ni classé faux
 * positif. Un risque accepté reste comptabilisé : il demeure une exposition
 * réelle, simplement assumée.
 */
export const OPEN_REMEDIATION_STATUSES: readonly DbRemediationStatus[] = [
  "NEW",
  "ANALYSIS",
  "TO_FIX",
  "IN_PROGRESS",
  "ACCEPTED",
];
