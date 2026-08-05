import type { Severity } from "@/components/ui/severity-badge";
import type { Status } from "@/components/ui/status-badge";

/**
 * Contrat de données présenté aux composants d'interface.
 *
 * Les dates y sont déjà formatées en français : le formatage est effectué une
 * seule fois côté serveur, ce qui garantit un rendu identique au serveur et au
 * navigateur et évite d'embarquer une bibliothèque de dates côté client.
 */

export type AssetCriticality = "critical" | "high" | "medium" | "low";
export type AssetStatus = "monitored" | "attention" | "offline";
export type Priority = "urgent" | "high" | "normal" | "low";
export type ScanStatus = "completed" | "processing" | "failed";
export type ScanType = "initial" | "validation";

export type RemediationStatusValue = Extract<
  Status,
  | "new"
  | "analysis"
  | "to_fix"
  | "in_progress"
  | "fixed"
  | "accepted"
  | "false_positive"
>;

export interface Asset {
  alias: string;
  criticalFindings: number;
  criticality: AssetCriticality;
  environment: string;
  id: string;
  ipAlias: string;
  lastScan: string;
  name: string;
  openFindings: number;
  os: string;
  owner: string;
  riskScore: number;
  services: string[];
  status: AssetStatus;
}

export interface Scan {
  assetId: string;
  criticalFindings: number;
  duration: string;
  findings: number;
  id: string;
  importedAt: string;
  importedBy: string;
  name: string;
  progress: number;
  scanDate: string;
  status: ScanStatus;
  type: ScanType;
  warnings: string[];
}

export interface Vulnerability {
  assetId: string;
  businessImpact: string;
  cves: string[];
  cvss: number;
  description: string;
  evidence: string;
  firstDetected: string;
  id: string;
  lastDetected: string;
  nvt: string;
  port: string;
  priority: Priority;
  protocol: string;
  references: string[];
  service: string;
  severity: Severity;
  solution: string;
  status: Status;
  title: string;
}

export interface RemediationHistory {
  date: string;
  id: string;
  label: string;
}

export interface RemediationTask {
  assetId: string;
  dueDate: string;
  /** Date d'échéance au format ISO (`AAAA-MM-JJ`), pour l'édition. */
  dueDateIso: string | null;
  history: RemediationHistory[];
  id: string;
  notes: string;
  owner: string;
  /** Identifiant du responsable lorsqu'il s'agit d'un compte de la plateforme. */
  ownerId: string | null;
  priority: Priority;
  status: RemediationStatusValue;
  title: string;
  vulnerabilityId: string;
}

/** Compte pouvant se voir assigner une tâche de remédiation. */
export interface AssignableOwner {
  id: string;
  name: string;
}

export interface ComparisonFinding {
  assetId: string;
  cvssAfter: number | null;
  cvssBefore: number | null;
  id: string;
  outcome: "fixed" | "persistent" | "new";
  severity: Severity;
  title: string;
}

export interface DashboardMetrics {
  criticalVulnerabilities: number;
  lastScan: string;
  monitoredAssets: number;
  openVulnerabilities: number;
  remediationRate: number;
  riskScore: number;
}

export interface SeverityDatum {
  color: string;
  name: string;
  value: number;
}

export interface TrendDatum {
  corrigees: number;
  month: string;
  ouvertes: number;
}

export interface AdminUserView {
  email: string;
  id: string;
  lastSeen: string;
  name: string;
  role: "ADMIN" | "ANALYST" | "VIEWER";
  status: string;
}

export interface AuditEventView {
  action: string;
  actor: string;
  category: string;
  date: string;
  id: string;
}

/** Correspondance valeur d'origine → alias, présentée avant insertion. */
export interface ImportAliasEntry {
  alias: string;
  kind: string;
  original: string;
}

/** Aperçu renvoyé par l'analyse d'un rapport, avant toute écriture. */
export interface ImportAnalysisView {
  aliases: ImportAliasEntry[];
  assetName: string;
  duplicateCount: number;
  fileName: string;
  importedCount: number;
  severityCounts: Record<string, number>;
  token: string;
  totalResults: number;
  warnings: string[];
}

/** Résultat d'un import confirmé. */
export interface ImportResultView {
  existingFindings: number;
  importedCount: number;
  newFindings: number;
  scanId: string;
}

/** Contenu structuré d'une analyse IA, après validation stricte. */
export interface AiAnalysisContent {
  assumptions: string[];
  businessImpact: string;
  confidence: number;
  humanValidationRequired: boolean;
  priority: string;
  remediationSteps: string[];
  riskExplanation: string;
  summary: string;
  technicalExplanation: string;
}

/** Analyse IA telle que présentée à l'interface. */
export interface AiAnalysisView {
  action: string;
  actionLabel: string;
  content: AiAnalysisContent;
  fallbackUsed: boolean;
  generatedAt: string;
  model: string;
  provider: string;
  warning: string | null;
}

/** État du fournisseur affiché dans l'administration — jamais la clé. */
export interface LlmStatusView {
  /**
   * Vrai lorsque les réponses sont produites localement, sans modèle de
   * langage ni appel réseau. L'information est affichée explicitement : un
   * utilisateur ne doit jamais prendre une réponse simulée pour une analyse.
   */
  demonstrationMode: boolean;
  fallbackReason: string | null;
  keyHint: string | null;
  lastCheckedAt: string | null;
  message: string;
  model: string;
  provider: string;
  reachable: boolean;
}

/** Identité de la personne connectée, résolue côté serveur à chaque requête. */
export interface AuthenticatedUser {
  email: string;
  id: string;
  name: string;
  organizationId: string;
  organizationName: string;
  role: "ADMIN" | "ANALYST" | "VIEWER";
}
