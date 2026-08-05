import { parisSummerInstant } from "../../src/lib/format";

/**
 * Scénario de démonstration ClevoGuard.
 *
 * Toutes les valeurs sont fictives : aucun hôte, domaine, adresse ou rapport
 * réel n'y figure. Les identifiants sont volontairement lisibles afin que les
 * URL de démonstration restent stables entre deux exécutions du seed.
 *
 * Les agrégats affichés par le tableau de bord découlent entièrement de ce jeu
 * de données :
 *   - 32 constats ouverts (3 critiques, 9 élevés, 14 moyens, 6 faibles) ;
 *   - 57 constats corrigés, soit un taux de remédiation de 64 % ;
 *   - un risque global de 68/100, moyenne des risques par actif pondérée par
 *     le nombre de constats ouverts ;
 *   - 12 constats corrigés entre le scan initial et le scan de validation.
 */

export type SeedSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
export type SeedRemediationStatus =
  | "NEW"
  | "ANALYSIS"
  | "TO_FIX"
  | "IN_PROGRESS"
  | "FIXED"
  | "ACCEPTED"
  | "FALSE_POSITIVE";
export type SeedPriority = "URGENT" | "HIGH" | "NORMAL" | "LOW";

export const organization = {
  id: "org-clevoguard-demo",
  slug: "clevoguard-demo",
  name: "ClevoGuard Démonstration",
} as const;

// ---------------------------------------------------------------------------
// Utilisateurs
// ---------------------------------------------------------------------------

export interface SeedUser {
  email: string;
  id: string;
  lastSeenAt: Date | null;
  name: string;
  passwordEnvVar: string;
  role: "ADMIN" | "ANALYST" | "VIEWER";
  status: "ACTIVE" | "INVITED" | "DISABLED";
}

export const users: SeedUser[] = [
  {
    id: "user-nora-benali",
    name: "Nora Benali",
    email: "nora.benali@demo.clevoguard.fr",
    role: "ADMIN",
    status: "ACTIVE",
    passwordEnvVar: "SEED_ADMIN_PASSWORD",
    lastSeenAt: parisSummerInstant(2026, 8, 4, 9, 42),
  },
  {
    id: "user-marc-dubois",
    name: "Marc Dubois",
    email: "marc.dubois@demo.clevoguard.fr",
    role: "ANALYST",
    status: "ACTIVE",
    passwordEnvVar: "SEED_ANALYST_PASSWORD",
    lastSeenAt: parisSummerInstant(2026, 8, 4, 8, 55),
  },
  {
    id: "user-sofia-martin",
    name: "Sofia Martin",
    email: "sofia.martin@demo.clevoguard.fr",
    role: "ANALYST",
    status: "ACTIVE",
    passwordEnvVar: "SEED_ANALYST_PASSWORD",
    lastSeenAt: parisSummerInstant(2026, 8, 3, 18, 12),
  },
  {
    id: "user-claire-bernard",
    name: "Claire Bernard",
    email: "claire.bernard@demo.clevoguard.fr",
    role: "VIEWER",
    status: "INVITED",
    passwordEnvVar: "SEED_VIEWER_PASSWORD",
    lastSeenAt: null,
  },
];

// ---------------------------------------------------------------------------
// Actifs
// ---------------------------------------------------------------------------

export interface SeedAsset {
  alias: string;
  criticality: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  environment: string;
  id: string;
  ipAlias: string;
  name: string;
  os: string;
  owner: string;
  riskScore: number;
  services: string[];
  status: "MONITORED" | "ATTENTION" | "OFFLINE";
}

export const assets: SeedAsset[] = [
  {
    id: "asset-vps-173",
    name: "VPS-173",
    alias: "ASSET-001",
    ipAlias: "HOST-001",
    environment: "Production",
    os: "Ubuntu Server 22.04 LTS",
    criticality: "CRITICAL",
    owner: "Équipe Plateforme",
    riskScore: 86,
    status: "ATTENTION",
    services: ["SSH · 22/tcp", "HTTPS · 443/tcp", "PostgreSQL · 5432/tcp"],
  },
  {
    id: "asset-vps-62",
    name: "VPS-62",
    alias: "ASSET-002",
    ipAlias: "HOST-002",
    environment: "Production",
    os: "Debian 12",
    criticality: "HIGH",
    owner: "Équipe Web",
    riskScore: 72,
    status: "ATTENTION",
    services: ["HTTP · 80/tcp", "HTTPS · 443/tcp", "SSH · 22/tcp"],
  },
  {
    id: "asset-windows-lab",
    name: "Windows-Lab-01",
    alias: "ASSET-003",
    ipAlias: "HOST-003",
    environment: "Laboratoire",
    os: "Windows Server 2022",
    criticality: "MEDIUM",
    owner: "SOC Lab",
    riskScore: 54,
    status: "MONITORED",
    services: ["RDP · 3389/tcp", "SMB · 445/tcp", "WinRM · 5985/tcp"],
  },
  {
    id: "asset-linux-lab",
    name: "Linux-Lab-01",
    alias: "ASSET-004",
    ipAlias: "HOST-004",
    environment: "Laboratoire",
    os: "Rocky Linux 9",
    criticality: "LOW",
    owner: "SOC Lab",
    riskScore: 31,
    status: "MONITORED",
    services: ["SSH · 22/tcp", "Node Exporter · 9100/tcp"],
  },
];

// ---------------------------------------------------------------------------
// Scans
// ---------------------------------------------------------------------------

export interface SeedScan {
  assetId: string;
  durationLabel: string;
  id: string;
  importedAt: Date;
  importedById: string;
  name: string;
  parseWarnings: string[];
  progress: number;
  scanEndedAt: Date | null;
  scanStartedAt: Date;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  type: "INITIAL" | "VALIDATION";
}

export const SCAN_INITIAL_VPS173 = "scan-initial-vps173";
export const SCAN_VALIDATION_VPS173 = "scan-validation-vps173";
export const SCAN_VPS62 = "scan-vps62";
export const SCAN_WINDOWS_LAB = "scan-windows-lab";
export const SCAN_LINUX_LAB = "scan-linux-lab";
export const SCAN_FAILED_WINDOWS = "scan-failed-windows";

export const scans: SeedScan[] = [
  {
    id: SCAN_VALIDATION_VPS173,
    name: "Validation VPS-173 — août",
    assetId: "asset-vps-173",
    type: "VALIDATION",
    status: "COMPLETED",
    progress: 100,
    scanStartedAt: parisSummerInstant(2026, 8, 2, 21, 32),
    scanEndedAt: parisSummerInstant(2026, 8, 2, 22, 14),
    importedAt: parisSummerInstant(2026, 8, 3, 8, 22),
    importedById: "user-nora-benali",
    durationLabel: "42 min",
    parseWarnings: ["2 résultats sans CVE associé"],
  },
  {
    id: SCAN_INITIAL_VPS173,
    name: "Scan initial VPS-173",
    assetId: "asset-vps-173",
    type: "INITIAL",
    status: "COMPLETED",
    progress: 100,
    scanStartedAt: parisSummerInstant(2026, 7, 20, 22, 11),
    scanEndedAt: parisSummerInstant(2026, 7, 20, 23, 2),
    importedAt: parisSummerInstant(2026, 7, 21, 9, 10),
    importedById: "user-nora-benali",
    durationLabel: "51 min",
    parseWarnings: [],
  },
  {
    id: SCAN_VPS62,
    name: "Scan hebdomadaire VPS-62",
    assetId: "asset-vps-62",
    type: "INITIAL",
    status: "COMPLETED",
    progress: 100,
    scanStartedAt: parisSummerInstant(2026, 8, 2, 21, 10),
    scanEndedAt: parisSummerInstant(2026, 8, 2, 21, 48),
    importedAt: parisSummerInstant(2026, 8, 3, 7, 55),
    importedById: "user-marc-dubois",
    durationLabel: "38 min",
    parseWarnings: [],
  },
  {
    id: SCAN_WINDOWS_LAB,
    name: "Contrôle Windows Lab",
    assetId: "asset-windows-lab",
    type: "VALIDATION",
    status: "PROCESSING",
    progress: 72,
    scanStartedAt: parisSummerInstant(2026, 8, 3, 8, 46),
    scanEndedAt: null,
    importedAt: parisSummerInstant(2026, 8, 3, 9, 14),
    importedById: "user-sofia-martin",
    durationLabel: "En cours",
    parseWarnings: [],
  },
  {
    id: SCAN_LINUX_LAB,
    name: "Baseline Linux Lab",
    assetId: "asset-linux-lab",
    type: "INITIAL",
    status: "COMPLETED",
    progress: 100,
    scanStartedAt: parisSummerInstant(2026, 7, 31, 16, 13),
    scanEndedAt: parisSummerInstant(2026, 7, 31, 16, 32),
    importedAt: parisSummerInstant(2026, 7, 31, 17, 1),
    importedById: "user-sofia-martin",
    durationLabel: "19 min",
    parseWarnings: ["1 service non identifié"],
  },
  {
    id: SCAN_FAILED_WINDOWS,
    name: "Découverte Windows — interrompue",
    assetId: "asset-windows-lab",
    type: "INITIAL",
    status: "FAILED",
    progress: 36,
    scanStartedAt: parisSummerInstant(2026, 7, 29, 13, 42),
    scanEndedAt: parisSummerInstant(2026, 7, 29, 13, 54),
    importedAt: parisSummerInstant(2026, 7, 29, 14, 18),
    importedById: "user-marc-dubois",
    durationLabel: "12 min",
    parseWarnings: ["Rapport incomplet : export OpenVAS interrompu"],
  },
];

// ---------------------------------------------------------------------------
// Constats
// ---------------------------------------------------------------------------

export interface SeedFinding {
  assetId: string;
  businessImpact: string;
  cves: string[];
  cvss: number;
  description: string;
  evidence: string;
  firstDetectedAt: Date;
  id: string;
  lastDetectedAt: Date;
  nvtOid: string;
  port: string;
  priority: SeedPriority;
  protocol: string;
  qod: number;
  referenceLinks: string[];
  /** Scans dans lesquels le constat a été observé. */
  scanIds: string[];
  service: string;
  severity: SeedSeverity;
  solution: string;
  status: SeedRemediationStatus;
  title: string;
}

const JULY_18 = parisSummerInstant(2026, 7, 18, 9, 30);
const JULY_20 = parisSummerInstant(2026, 7, 20, 23, 2);
const JULY_25 = parisSummerInstant(2026, 7, 25, 10, 0);
const JULY_31 = parisSummerInstant(2026, 7, 31, 16, 32);
const AUGUST_1 = parisSummerInstant(2026, 8, 1, 18, 5);
const AUGUST_2_VPS173 = parisSummerInstant(2026, 8, 2, 22, 14);
const AUGUST_2_VPS62 = parisSummerInstant(2026, 8, 2, 21, 48);
const AUGUST_3_WINDOWS = parisSummerInstant(2026, 8, 3, 8, 46);

/**
 * Constats détaillés servant de fil conducteur à la démonstration. Ils portent
 * un texte technique complet ; les constats générés plus bas complètent les
 * volumes sans alourdir ce fichier.
 */
export const heroFindings: SeedFinding[] = [
  {
    id: "vuln-regresshion",
    title: "RegreSSHion — OpenSSH",
    assetId: "asset-vps-173",
    severity: "CRITICAL",
    cvss: 9.8,
    cves: ["CVE-2024-6387"],
    port: "22",
    protocol: "TCP",
    service: "OpenSSH 8.9p1",
    status: "TO_FIX",
    priority: "URGENT",
    qod: 95,
    firstDetectedAt: JULY_20,
    lastDetectedAt: AUGUST_2_VPS173,
    nvtOid: "1.3.6.1.4.1.25623.1.0.151873",
    description:
      "Le service OpenSSH exposé utilise une version affectée par une condition de concurrence dans le gestionnaire de signaux de glibc.",
    evidence: "Bannière observée : SSH-2.0-OpenSSH_8.9p1 Ubuntu-3ubuntu0.7",
    businessImpact:
      "Une exploitation réussie pourrait permettre une exécution de code non authentifiée et compromettre le serveur de production.",
    solution:
      "Appliquer les correctifs de sécurité Ubuntu, redémarrer sshd puis lancer un scan de validation ciblé.",
    referenceLinks: [
      "CVE-2024-6387",
      "USN-6859-1",
      "OpenSSH Security Advisory",
    ],
    scanIds: [SCAN_INITIAL_VPS173, SCAN_VALIDATION_VPS173],
  },
  {
    id: "vuln-postgresql",
    title: "PostgreSQL exposé hors périmètre d’administration",
    assetId: "asset-vps-173",
    severity: "CRITICAL",
    cvss: 9.1,
    cves: [],
    port: "5432",
    protocol: "TCP",
    service: "PostgreSQL 14",
    status: "NEW",
    priority: "URGENT",
    qod: 80,
    firstDetectedAt: AUGUST_2_VPS173,
    lastDetectedAt: AUGUST_2_VPS173,
    nvtOid: "CG-NET-0004",
    description:
      "Le service PostgreSQL répond depuis un segment qui ne fait pas partie du réseau d’administration attendu.",
    evidence: "Connexion TCP établie depuis la zone de scan externe simulée.",
    businessImpact:
      "L’exposition augmente fortement la surface d’attaque d’une base contenant des données applicatives sensibles.",
    solution:
      "Restreindre le port 5432 aux sous-réseaux d’administration et vérifier les règles pg_hba.conf.",
    referenceLinks: ["CIS PostgreSQL 14 Benchmark · 2.1"],
    scanIds: [SCAN_VALIDATION_VPS173],
  },
  {
    id: "vuln-tls-vps173",
    title: "Suites TLS faibles encore acceptées",
    assetId: "asset-vps-173",
    severity: "HIGH",
    cvss: 7.5,
    cves: [],
    port: "443",
    protocol: "TCP",
    service: "HTTPS",
    status: "ANALYSIS",
    priority: "HIGH",
    qod: 90,
    firstDetectedAt: JULY_20,
    lastDetectedAt: AUGUST_2_VPS173,
    nvtOid: "1.3.6.1.4.1.25623.1.0.108031",
    description:
      "Le serveur accepte encore des suites CBC et RSA sans confidentialité persistante.",
    evidence: "TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA accepté.",
    businessImpact:
      "La configuration réduit la robustesse cryptographique du canal exposé à Internet.",
    solution: "Conserver TLS 1.2/1.3 et privilégier les suites AEAD modernes.",
    referenceLinks: ["ANSSI TLS v1.2", "Mozilla Server Side TLS"],
    scanIds: [SCAN_INITIAL_VPS173, SCAN_VALIDATION_VPS173],
  },
  {
    id: "vuln-cert-expiry",
    title: "Certificat TLS proche de l’expiration",
    assetId: "asset-vps-173",
    severity: "MEDIUM",
    cvss: 4.0,
    cves: [],
    port: "443",
    protocol: "TCP",
    service: "HTTPS",
    status: "IN_PROGRESS",
    priority: "NORMAL",
    qod: 99,
    firstDetectedAt: AUGUST_2_VPS173,
    lastDetectedAt: AUGUST_2_VPS173,
    nvtOid: "1.3.6.1.4.1.25623.1.0.103955",
    description: "Le certificat présenté expire dans moins de trente jours.",
    evidence: "Expiration simulée : 27 août 2026.",
    businessImpact:
      "Une expiration provoquerait des alertes navigateur et une interruption des intégrations clientes.",
    solution: "Renouveler le certificat et vérifier l’automatisation ACME.",
    referenceLinks: ["CA/B Forum Baseline Requirements"],
    scanIds: [SCAN_VALIDATION_VPS173],
  },
  {
    id: "vuln-banner",
    title: "Bannière serveur détaillée",
    assetId: "asset-vps-173",
    severity: "INFO",
    cvss: 0,
    cves: [],
    port: "443",
    protocol: "TCP",
    service: "HTTPS",
    status: "FIXED",
    priority: "LOW",
    qod: 80,
    firstDetectedAt: JULY_20,
    lastDetectedAt: JULY_20,
    nvtOid: "CG-WEB-0001",
    description:
      "La réponse divulguait auparavant la version précise du serveur web.",
    evidence: "Constat initial : Server: nginx/1.22.1.",
    businessImpact:
      "La divulgation facilite la sélection de vulnérabilités connues.",
    solution: "Configuration server_tokens off appliquée et validée.",
    referenceLinks: ["CIS Nginx Benchmark"],
    scanIds: [SCAN_INITIAL_VPS173],
  },
  {
    id: "vuln-nginx",
    title: "Nginx HTTP/2 — déni de service",
    assetId: "asset-vps-62",
    severity: "CRITICAL",
    cvss: 9.0,
    cves: ["CVE-2024-32760"],
    port: "443",
    protocol: "TCP",
    service: "nginx 1.22.1",
    status: "IN_PROGRESS",
    priority: "URGENT",
    qod: 95,
    firstDetectedAt: JULY_18,
    lastDetectedAt: AUGUST_2_VPS62,
    nvtOid: "1.3.6.1.4.1.25623.1.0.152114",
    description:
      "La pile HTTP/2 détectée peut être amenée à consommer excessivement les ressources du serveur.",
    evidence: "ALPN négocié : h2 ; version serveur déclarée : nginx/1.22.1",
    businessImpact:
      "Une saturation du frontal peut rendre l’application publique indisponible.",
    solution:
      "Mettre à niveau Nginx vers le paquet corrigé distribué par Debian et limiter les connexions HTTP/2 simultanées.",
    referenceLinks: ["CVE-2024-32760", "DSA-5691-1"],
    scanIds: [SCAN_VPS62],
  },
  {
    id: "vuln-redis",
    title: "Redis accessible sans cloisonnement réseau",
    assetId: "asset-vps-62",
    severity: "HIGH",
    cvss: 8.2,
    cves: [],
    port: "6379",
    protocol: "TCP",
    service: "Redis 7.0",
    status: "NEW",
    priority: "HIGH",
    qod: 85,
    firstDetectedAt: AUGUST_2_VPS62,
    lastDetectedAt: AUGUST_2_VPS62,
    nvtOid: "CG-NET-0011",
    description:
      "Redis est joignable depuis une zone plus large que le sous-réseau applicatif attendu.",
    evidence: "Réponse PONG observée sur le port 6379 depuis la sonde.",
    businessImpact:
      "L’accès au cache pourrait exposer des données de session et affecter la disponibilité applicative.",
    solution: "Limiter Redis au réseau applicatif privé, activer TLS et ACL.",
    referenceLinks: ["Redis Security"],
    scanIds: [SCAN_VPS62],
  },
  {
    id: "vuln-hsts",
    title: "En-tête HSTS absent",
    assetId: "asset-vps-62",
    severity: "MEDIUM",
    cvss: 4.3,
    cves: [],
    port: "443",
    protocol: "TCP",
    service: "HTTPS",
    status: "FIXED",
    priority: "NORMAL",
    qod: 98,
    firstDetectedAt: JULY_18,
    // Corrigé le 2 août à 16 h 30, soit avant le scan de 21 h 48 : le constat
    // n'apparaît donc dans aucune occurrence des scans encore présents en base.
    lastDetectedAt: JULY_18,
    nvtOid: "1.3.6.1.4.1.25623.1.0.105586",
    description:
      "Strict-Transport-Security n’était pas présent sur les réponses HTTPS.",
    evidence: "Réponse HTTP 200 sans en-tête Strict-Transport-Security.",
    businessImpact:
      "Un premier accès HTTP pouvait rester exposé à une tentative de rétrogradation.",
    solution:
      "HSTS ajouté avec une durée progressive après validation des sous-domaines.",
    referenceLinks: ["RFC 6797"],
    scanIds: [],
  },
  {
    id: "vuln-x-content",
    title: "En-têtes de sécurité web incomplets",
    assetId: "asset-vps-62",
    severity: "LOW",
    cvss: 3.1,
    cves: [],
    port: "443",
    protocol: "TCP",
    service: "HTTPS",
    status: "NEW",
    priority: "LOW",
    qod: 97,
    firstDetectedAt: AUGUST_2_VPS62,
    lastDetectedAt: AUGUST_2_VPS62,
    nvtOid: "CG-WEB-0012",
    description:
      "X-Content-Type-Options et Referrer-Policy ne sont pas présents sur certaines réponses.",
    evidence: "En-têtes absents sur /assets/.",
    businessImpact:
      "Le navigateur dispose de moins de protections défensives contextuelles.",
    solution: "Ajouter les en-têtes au niveau du proxy inverse.",
    referenceLinks: ["OWASP Secure Headers Project"],
    scanIds: [SCAN_VPS62],
  },
  {
    id: "vuln-smb-signing",
    title: "Signature SMB non obligatoire",
    assetId: "asset-windows-lab",
    severity: "HIGH",
    cvss: 8.1,
    cves: [],
    port: "445",
    protocol: "TCP",
    service: "Microsoft-DS",
    status: "ANALYSIS",
    priority: "HIGH",
    qod: 90,
    firstDetectedAt: JULY_25,
    lastDetectedAt: AUGUST_3_WINDOWS,
    nvtOid: "1.3.6.1.4.1.25623.1.0.902036",
    description: "Le serveur SMB n’impose pas la signature des échanges.",
    evidence: "SMB2 signing enabled: true; required: false.",
    businessImpact:
      "Un attaquant présent sur le réseau pourrait tenter une interception ou un relais d’authentification.",
    solution:
      "Activer « Microsoft network server: Digitally sign communications (always) » par stratégie de groupe.",
    referenceLinks: ["CIS Microsoft Windows Server 2022 · 2.3.9.2"],
    scanIds: [SCAN_WINDOWS_LAB],
  },
  {
    id: "vuln-rdp-nla",
    title: "Authentification NLA non exigée pour RDP",
    assetId: "asset-windows-lab",
    severity: "HIGH",
    cvss: 7.4,
    cves: [],
    port: "3389",
    protocol: "TCP",
    service: "RDP",
    status: "IN_PROGRESS",
    priority: "HIGH",
    qod: 88,
    firstDetectedAt: JULY_25,
    lastDetectedAt: AUGUST_3_WINDOWS,
    nvtOid: "1.3.6.1.4.1.25623.1.0.108797",
    description:
      "Le service RDP accepte une négociation sans Network Level Authentication.",
    evidence: "CredSSP non requis lors de la négociation RDP.",
    businessImpact:
      "L’hôte est davantage exposé aux attaques pré-authentification et au déni de service.",
    solution: "Exiger NLA et limiter RDP au bastion d’administration.",
    referenceLinks: ["Microsoft RDP Security Guidance"],
    scanIds: [SCAN_WINDOWS_LAB],
  },
  {
    id: "vuln-icmp",
    title: "Horodatage ICMP divulgué",
    assetId: "asset-windows-lab",
    severity: "LOW",
    cvss: 2.1,
    cves: ["CVE-1999-0524"],
    port: "ICMP",
    protocol: "ICMP",
    service: "ICMP Timestamp",
    status: "ACCEPTED",
    priority: "LOW",
    qod: 99,
    firstDetectedAt: JULY_25,
    lastDetectedAt: AUGUST_1,
    nvtOid: "1.3.6.1.4.1.25623.1.0.103190",
    description: "L’hôte répond aux requêtes ICMP timestamp.",
    evidence: "Réponse ICMP type 14 reçue.",
    businessImpact:
      "L’information peut faciliter marginalement la reconnaissance réseau.",
    solution:
      "Bloquer les types ICMP timestamp si aucune dépendance ne les requiert.",
    referenceLinks: ["CVE-1999-0524"],
    scanIds: [SCAN_WINDOWS_LAB],
  },
  {
    id: "vuln-node-exporter",
    title: "Métriques système exposées sans authentification",
    assetId: "asset-linux-lab",
    severity: "MEDIUM",
    cvss: 5.3,
    cves: [],
    port: "9100",
    protocol: "TCP",
    service: "Prometheus Node Exporter",
    status: "ACCEPTED",
    priority: "NORMAL",
    qod: 95,
    firstDetectedAt: JULY_31,
    lastDetectedAt: JULY_31,
    nvtOid: "CG-WEB-0008",
    description:
      "L’endpoint de métriques est accessible sans authentification depuis le réseau de laboratoire.",
    evidence: "GET /metrics retourne HTTP 200.",
    businessImpact:
      "Les métriques peuvent révéler des informations utiles à la cartographie interne.",
    solution:
      "Filtrer l’accès à la sonde Prometheus et ajouter une protection TLS côté proxy.",
    referenceLinks: ["Prometheus Security Model"],
    scanIds: [SCAN_LINUX_LAB],
  },
  {
    id: "vuln-ssh-password",
    title: "Authentification SSH par mot de passe active",
    assetId: "asset-linux-lab",
    severity: "MEDIUM",
    cvss: 5.9,
    cves: [],
    port: "22",
    protocol: "TCP",
    service: "OpenSSH 8.7",
    status: "ANALYSIS",
    priority: "NORMAL",
    qod: 92,
    firstDetectedAt: JULY_31,
    lastDetectedAt: JULY_31,
    nvtOid: "CG-SSH-0003",
    description:
      "Le serveur autorise encore l’authentification SSH par mot de passe.",
    evidence: "Méthodes proposées : publickey,password.",
    businessImpact:
      "Cette configuration augmente l’exposition aux tentatives d’authentification automatisées.",
    solution:
      "Désactiver PasswordAuthentication après validation des accès par clé.",
    referenceLinks: ["CIS Rocky Linux 9 · 5.1.12"],
    scanIds: [SCAN_LINUX_LAB],
  },
];

// ---------------------------------------------------------------------------
// Génération des constats complémentaires
// ---------------------------------------------------------------------------

interface Template {
  description: string;
  port: string;
  protocol: string;
  service: string;
  solution: string;
  title: string;
}

const templatesBySeverity: Record<
  "CRITICAL" | "HIGH" | "MEDIUM" | "LOW",
  Template[]
> = {
  CRITICAL: [
    {
      title: "Répertoire de sauvegarde exposé",
      service: "HTTPS",
      port: "443",
      protocol: "TCP",
      description:
        "Une archive de sauvegarde était accessible sans authentification sur le service web.",
      solution: "Retirer l’archive et restreindre l’accès au répertoire.",
    },
    {
      title: "Interface d’administration accessible publiquement",
      service: "HTTPS",
      port: "8443",
      protocol: "TCP",
      description:
        "La console d’administration répondait depuis une zone non restreinte.",
      solution: "Limiter l’accès au réseau d’administration et activer le MFA.",
    },
    {
      title: "Correctifs noyau critiques manquants",
      service: "Système",
      port: "général",
      protocol: "TCP",
      description:
        "Le noyau exécuté était affecté par des vulnérabilités d’élévation de privilèges.",
      solution: "Appliquer les correctifs distribution puis redémarrer l’hôte.",
    },
  ],
  HIGH: [
    {
      title: "Version d’OpenSSL affectée par une vulnérabilité connue",
      service: "HTTPS",
      port: "443",
      protocol: "TCP",
      description:
        "La bibliothèque cryptographique détectée fait l’objet d’un avis de sécurité.",
      solution: "Mettre à niveau le paquet et redémarrer les services liés.",
    },
    {
      title: "Protocole SMBv1 encore activé",
      service: "Microsoft-DS",
      port: "445",
      protocol: "TCP",
      description:
        "Le dialecte SMBv1, obsolète, reste négociable par les clients.",
      solution: "Désactiver SMBv1 et valider la compatibilité des clients.",
    },
    {
      title: "Politique de mot de passe permissive",
      service: "Système",
      port: "général",
      protocol: "TCP",
      description:
        "La longueur minimale et l’historique des mots de passe sont insuffisants.",
      solution: "Durcir la stratégie conformément au référentiel interne.",
    },
    {
      title: "Service de test resté exposé",
      service: "HTTP",
      port: "8080",
      protocol: "TCP",
      description:
        "Un service de recette répond sur l’interface publique de l’hôte.",
      solution: "Arrêter le service ou le restreindre au réseau interne.",
    },
    {
      title: "Rotation des clés SSH non appliquée",
      service: "OpenSSH",
      port: "22",
      protocol: "TCP",
      description:
        "Des clés d’accès dépassent la durée de vie définie par la politique interne.",
      solution: "Renouveler les clés et retirer les entrées obsolètes.",
    },
  ],
  MEDIUM: [
    {
      title: "En-tête Content-Security-Policy absent",
      service: "HTTPS",
      port: "443",
      protocol: "TCP",
      description:
        "Aucune politique de sécurité du contenu n’est déclarée par l’application.",
      solution: "Déployer une CSP en mode rapport puis en mode bloquant.",
    },
    {
      title: "Cookie de session sans attribut Secure",
      service: "HTTPS",
      port: "443",
      protocol: "TCP",
      description:
        "Un cookie de session peut être transmis sur un canal non chiffré.",
      solution: "Ajouter les attributs Secure, HttpOnly et SameSite.",
    },
    {
      title: "Méthodes HTTP inutiles autorisées",
      service: "HTTPS",
      port: "443",
      protocol: "TCP",
      description:
        "Les méthodes TRACE et OPTIONS sont acceptées par le serveur web.",
      solution: "Restreindre les méthodes aux seuls verbes nécessaires.",
    },
    {
      title: "Version du serveur applicatif divulguée",
      service: "HTTPS",
      port: "443",
      protocol: "TCP",
      description:
        "Les réponses exposent la version exacte du serveur applicatif.",
      solution: "Masquer la bannière au niveau du proxy inverse.",
    },
    {
      title: "Journalisation d’audit incomplète",
      service: "Système",
      port: "général",
      protocol: "TCP",
      description:
        "Certaines catégories d’événements de sécurité ne sont pas journalisées.",
      solution: "Compléter la configuration d’audit et centraliser les traces.",
    },
    {
      title: "Certificat auto-signé sur un service interne",
      service: "HTTPS",
      port: "8443",
      protocol: "TCP",
      description:
        "Le service présente un certificat non émis par l’autorité interne.",
      solution:
        "Émettre un certificat depuis l’autorité de certification interne.",
    },
    {
      title: "Protocole SNMP v2c actif",
      service: "SNMP",
      port: "161",
      protocol: "UDP",
      description:
        "La supervision utilise une version de SNMP sans chiffrement.",
      solution: "Migrer vers SNMPv3 avec authentification et chiffrement.",
    },
    {
      title: "Partage réseau accessible en lecture anonyme",
      service: "Microsoft-DS",
      port: "445",
      protocol: "TCP",
      description:
        "Un partage autorise l’énumération de son contenu sans authentification.",
      solution: "Restreindre les droits du partage aux groupes concernés.",
    },
    {
      title: "Délai d’expiration de session trop long",
      service: "HTTPS",
      port: "443",
      protocol: "TCP",
      description:
        "Les sessions applicatives restent valides bien au-delà du besoin métier.",
      solution:
        "Réduire la durée de vie des sessions et forcer la réauthentification.",
    },
    {
      title: "Sauvegardes non chiffrées au repos",
      service: "Système",
      port: "général",
      protocol: "TCP",
      description:
        "Le volume de sauvegarde ne présente pas de chiffrement au repos.",
      solution: "Activer le chiffrement du volume et vérifier la restauration.",
    },
  ],
  LOW: [
    {
      title: "Bannière de service verbeuse",
      service: "SSH",
      port: "22",
      protocol: "TCP",
      description: "La bannière du service détaille la distribution utilisée.",
      solution: "Réduire le contenu de la bannière.",
    },
    {
      title: "Réponse ICMP echo autorisée depuis l’extérieur",
      service: "ICMP",
      port: "ICMP",
      protocol: "ICMP",
      description: "L’hôte répond aux requêtes echo depuis la zone de scan.",
      solution: "Filtrer les requêtes ICMP non nécessaires en bordure.",
    },
    {
      title: "En-tête Referrer-Policy absent",
      service: "HTTPS",
      port: "443",
      protocol: "TCP",
      description: "Aucune politique de référent n’est déclarée.",
      solution: "Définir une politique de référent restrictive.",
    },
    {
      title: "Chemin applicatif divulgué dans une page d’erreur",
      service: "HTTPS",
      port: "443",
      protocol: "TCP",
      description:
        "Une page d’erreur expose l’arborescence de déploiement de l’application.",
      solution: "Configurer des pages d’erreur génériques.",
    },
  ],
};

const cvssBySeverity: Record<"CRITICAL" | "HIGH" | "MEDIUM" | "LOW", number[]> =
  {
    CRITICAL: [9.1, 9.4, 9.8],
    HIGH: [7.2, 7.5, 7.8, 8.1, 8.4],
    MEDIUM: [4.3, 4.8, 5.3, 5.8, 6.1, 6.5],
    LOW: [2.1, 2.6, 3.1, 3.7],
  };

const priorityBySeverity: Record<
  "CRITICAL" | "HIGH" | "MEDIUM" | "LOW",
  SeedPriority
> = {
  CRITICAL: "URGENT",
  HIGH: "HIGH",
  MEDIUM: "NORMAL",
  LOW: "LOW",
};

interface GeneratedSpec {
  assetId: string;
  /** Sévérité et nombre de constats à produire pour chaque groupe. */
  groups: {
    count: number;
    severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  }[];
  scanIds: string[];
  status: "OPEN" | "FIXED";
}

let sequence = 0;

function buildGroup(spec: GeneratedSpec): SeedFinding[] {
  const asset = assets.find(({ id }) => id === spec.assetId);
  if (!asset) throw new Error(`Actif inconnu : ${spec.assetId}`);

  const results: SeedFinding[] = [];

  for (const group of spec.groups) {
    const pool = templatesBySeverity[group.severity];
    const scores = cvssBySeverity[group.severity];

    for (let index = 0; index < group.count; index += 1) {
      sequence += 1;

      const template = pool[sequence % pool.length] as Template;
      const cvss = scores[sequence % scores.length] as number;

      results.push({
        id: `vuln-gen-${sequence}`,
        title: template.title,
        assetId: spec.assetId,
        severity: group.severity,
        cvss,
        cves: [],
        port: template.port,
        protocol: template.protocol,
        service: template.service,
        status: spec.status === "FIXED" ? "FIXED" : "NEW",
        priority: priorityBySeverity[group.severity],
        qod: 80,
        firstDetectedAt: JULY_18,
        lastDetectedAt: spec.status === "FIXED" ? JULY_20 : AUGUST_2_VPS173,
        // L'OID intègre le numéro de séquence : l'empreinte reste unique même
        // lorsque deux constats partagent le même modèle et le même port.
        nvtOid: `CG-GEN-${String(sequence).padStart(4, "0")}`,
        description: template.description,
        evidence: `Observation consignée lors de l’analyse de ${asset.alias}.`,
        businessImpact:
          "L’écart relevé augmente la surface d’attaque de l’actif concerné.",
        solution: template.solution,
        referenceLinks: ["Référentiel de durcissement interne"],
        scanIds: spec.scanIds,
      });
    }
  }

  return results;
}

/**
 * Répartition retenue pour atteindre exactement les agrégats du scénario.
 *
 * Les constats corrigés des actifs ne disposant que d'un seul scan importé ne
 * sont rattachés à aucune occurrence : ils ont été détectés puis traités avant
 * la période couverte par les rapports présents en base.
 */
export function buildGeneratedFindings(): SeedFinding[] {
  sequence = 0;

  return [
    // VPS-173 — 7 constats ouverts persistants (vus dans les deux scans).
    ...buildGroup({
      assetId: "asset-vps-173",
      status: "OPEN",
      scanIds: [SCAN_INITIAL_VPS173, SCAN_VALIDATION_VPS173],
      groups: [
        { severity: "HIGH", count: 2 },
        { severity: "MEDIUM", count: 3 },
        { severity: "LOW", count: 2 },
      ],
    }),
    // VPS-173 — 1 constat ouvert apparu au scan de validation.
    ...buildGroup({
      assetId: "asset-vps-173",
      status: "OPEN",
      scanIds: [SCAN_VALIDATION_VPS173],
      groups: [{ severity: "MEDIUM", count: 1 }],
    }),
    // VPS-173 — 11 constats corrigés, dont 3 critiques, vus au scan initial.
    ...buildGroup({
      assetId: "asset-vps-173",
      status: "FIXED",
      scanIds: [SCAN_INITIAL_VPS173],
      groups: [
        { severity: "CRITICAL", count: 3 },
        { severity: "HIGH", count: 3 },
        { severity: "MEDIUM", count: 3 },
        { severity: "LOW", count: 2 },
      ],
    }),
    // VPS-62 — 6 constats ouverts.
    ...buildGroup({
      assetId: "asset-vps-62",
      status: "OPEN",
      scanIds: [SCAN_VPS62],
      groups: [
        { severity: "HIGH", count: 2 },
        { severity: "MEDIUM", count: 3 },
        { severity: "LOW", count: 1 },
      ],
    }),
    // VPS-62 — 17 constats corrigés antérieurs aux scans importés.
    ...buildGroup({
      assetId: "asset-vps-62",
      status: "FIXED",
      scanIds: [],
      groups: [
        { severity: "HIGH", count: 5 },
        { severity: "MEDIUM", count: 8 },
        { severity: "LOW", count: 4 },
      ],
    }),
    // Windows-Lab-01 — 4 constats ouverts.
    ...buildGroup({
      assetId: "asset-windows-lab",
      status: "OPEN",
      scanIds: [SCAN_WINDOWS_LAB],
      groups: [
        { severity: "HIGH", count: 1 },
        { severity: "MEDIUM", count: 2 },
        { severity: "LOW", count: 1 },
      ],
    }),
    // Windows-Lab-01 — 15 constats corrigés.
    ...buildGroup({
      assetId: "asset-windows-lab",
      status: "FIXED",
      scanIds: [],
      groups: [
        { severity: "HIGH", count: 4 },
        { severity: "MEDIUM", count: 7 },
        { severity: "LOW", count: 4 },
      ],
    }),
    // Linux-Lab-01 — 2 constats ouverts.
    ...buildGroup({
      assetId: "asset-linux-lab",
      status: "OPEN",
      scanIds: [SCAN_LINUX_LAB],
      groups: [{ severity: "MEDIUM", count: 2 }],
    }),
    // Linux-Lab-01 — 12 constats corrigés.
    ...buildGroup({
      assetId: "asset-linux-lab",
      status: "FIXED",
      scanIds: [],
      groups: [
        { severity: "HIGH", count: 3 },
        { severity: "MEDIUM", count: 6 },
        { severity: "LOW", count: 3 },
      ],
    }),
  ];
}

// ---------------------------------------------------------------------------
// Remédiation
// ---------------------------------------------------------------------------

export interface SeedTask {
  comments: { at: Date; author: string; body: string }[];
  dueDate: Date;
  findingId: string;
  id: string;
  notes: string;
  ownerId: string | null;
  ownerLabel: string;
  priority: SeedPriority;
  status: SeedRemediationStatus;
  title: string;
}

export const remediationTasks: SeedTask[] = [
  {
    id: "task-openssh",
    title: "Corriger OpenSSH sur VPS-173",
    findingId: "vuln-regresshion",
    ownerId: null,
    ownerLabel: "Yanis Morel",
    priority: "URGENT",
    status: "TO_FIX",
    dueDate: parisSummerInstant(2026, 8, 5),
    notes:
      "Correctif validé en préproduction. Fenêtre de maintenance à confirmer avec Plateforme.",
    comments: [
      {
        body: "Tâche créée depuis la vulnérabilité",
        author: "Nora Benali",
        at: parisSummerInstant(2026, 7, 21, 9, 30),
      },
      {
        body: "Correctif testé en préproduction",
        author: "Yanis Morel",
        at: parisSummerInstant(2026, 8, 2, 14, 5),
      },
    ],
  },
  {
    id: "task-postgresql",
    title: "Restreindre l’exposition PostgreSQL",
    findingId: "vuln-postgresql",
    ownerId: null,
    ownerLabel: "Camille Petit",
    priority: "URGENT",
    status: "NEW",
    dueDate: parisSummerInstant(2026, 8, 4),
    notes:
      "Vérifier les flux applicatifs avant fermeture de la règle pare-feu.",
    comments: [
      {
        body: "Tâche créée automatiquement",
        author: "Système",
        at: parisSummerInstant(2026, 8, 3, 8, 25),
      },
    ],
  },
  {
    id: "task-nginx",
    title: "Mettre à jour Nginx sur VPS-62",
    findingId: "vuln-nginx",
    ownerId: null,
    ownerLabel: "Léa Robert",
    priority: "URGENT",
    status: "IN_PROGRESS",
    dueDate: parisSummerInstant(2026, 8, 6),
    notes: "Déploiement canari en cours sur 10 % du trafic.",
    comments: [
      {
        body: "Tâche créée",
        author: "Marc Dubois",
        at: parisSummerInstant(2026, 7, 19, 10, 0),
      },
      {
        body: "Assignée à Léa Robert",
        author: "Marc Dubois",
        at: parisSummerInstant(2026, 7, 22, 11, 15),
      },
      {
        body: "Déploiement canari démarré",
        author: "Léa Robert",
        at: parisSummerInstant(2026, 8, 3, 9, 40),
      },
    ],
  },
  {
    id: "task-smb",
    title: "Rendre la signature SMB obligatoire",
    findingId: "vuln-smb-signing",
    ownerId: null,
    ownerLabel: "Thomas Leroy",
    priority: "HIGH",
    status: "ANALYSIS",
    dueDate: parisSummerInstant(2026, 8, 12),
    notes: "Évaluer la compatibilité avec le poste d’intégration historique.",
    comments: [
      {
        body: "Analyse d’impact demandée",
        author: "Sofia Martin",
        at: parisSummerInstant(2026, 8, 1, 15, 20),
      },
    ],
  },
  {
    id: "task-hsts",
    title: "Activer HSTS sur le frontal public",
    findingId: "vuln-hsts",
    ownerId: null,
    ownerLabel: "Léa Robert",
    priority: "NORMAL",
    status: "FIXED",
    dueDate: parisSummerInstant(2026, 8, 18),
    notes: "max-age initial de 7 jours, montée progressive planifiée.",
    comments: [
      {
        body: "Tâche créée",
        author: "Marc Dubois",
        at: parisSummerInstant(2026, 7, 19, 10, 5),
      },
      {
        body: "Correction déployée",
        author: "Léa Robert",
        at: parisSummerInstant(2026, 8, 2, 16, 30),
      },
    ],
  },
  {
    id: "task-node-exporter",
    title: "Documenter l’acceptation Node Exporter",
    findingId: "vuln-node-exporter",
    ownerId: "user-nora-benali",
    ownerLabel: "Nora Benali",
    priority: "LOW",
    status: "ACCEPTED",
    dueDate: parisSummerInstant(2026, 8, 22),
    notes:
      "Risque limité au VLAN de laboratoire, expiration de l’acceptation dans 90 jours.",
    comments: [
      {
        body: "Risque accepté temporairement",
        author: "Nora Benali",
        at: parisSummerInstant(2026, 8, 1, 17, 45),
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Journal d'audit initial
// ---------------------------------------------------------------------------

export interface SeedAuditEvent {
  action: string;
  actorId: string | null;
  actorLabel: string;
  at: Date;
  category:
    | "AUTH"
    | "SCAN"
    | "VULNERABILITY"
    | "REMEDIATION"
    | "REPORT"
    | "ADMINISTRATION"
    | "SYSTEM";
  label: string;
}

export const auditEvents: SeedAuditEvent[] = [
  {
    actorId: "user-nora-benali",
    actorLabel: "Nora Benali",
    category: "SCAN",
    action: "scan.import",
    label: "Import du scan Validation VPS-173 — août",
    at: parisSummerInstant(2026, 8, 3, 8, 22),
  },
  {
    actorId: "user-marc-dubois",
    actorLabel: "Marc Dubois",
    category: "REMEDIATION",
    action: "remediation.priority.update",
    label: "Changement de priorité sur CVE-2024-32760",
    at: parisSummerInstant(2026, 8, 3, 8, 3),
  },
  {
    actorId: "user-sofia-martin",
    actorLabel: "Sofia Martin",
    category: "SCAN",
    action: "scan.import",
    label: "Lancement du contrôle Windows Lab",
    at: parisSummerInstant(2026, 8, 3, 7, 46),
  },
  {
    actorId: "user-nora-benali",
    actorLabel: "Nora Benali",
    category: "ADMINISTRATION",
    action: "administration.llm.view",
    label: "Consultation de la configuration LLM",
    at: parisSummerInstant(2026, 8, 2, 17, 30),
  },
  {
    actorId: "user-marc-dubois",
    actorLabel: "Marc Dubois",
    category: "REPORT",
    action: "report.preview",
    label: "Export de l’aperçu technique",
    at: parisSummerInstant(2026, 8, 2, 16, 11),
  },
  {
    actorId: null,
    actorLabel: "Système",
    category: "SYSTEM",
    action: "system.audit.rotate",
    label: "Rotation du journal d’audit terminée",
    at: parisSummerInstant(2026, 8, 2, 2, 0),
  },
];

// ---------------------------------------------------------------------------
// Comparaison initial / validation
// ---------------------------------------------------------------------------

export const comparison = {
  id: "comparison-vps173-aout",
  baselineScanId: SCAN_INITIAL_VPS173,
  validationScanId: SCAN_VALIDATION_VPS173,
  generatedById: "user-nora-benali",
} as const;
