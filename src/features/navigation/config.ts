import {
  Bot,
  Boxes,
  ChartNoAxesCombined,
  FileChartColumn,
  GitCompareArrows,
  LayoutDashboard,
  ScanSearch,
  Settings2,
  ShieldAlert,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export interface NavigationItem {
  href: string;
  icon: LucideIcon;
  label: string;
}

export const primaryNavigation: NavigationItem[] = [
  { href: "/", label: "Vue d’ensemble", icon: LayoutDashboard },
  { href: "/actifs", label: "Actifs", icon: Boxes },
  { href: "/scans", label: "Scans", icon: ScanSearch },
  { href: "/vulnerabilites", label: "Vulnérabilités", icon: ShieldAlert },
  { href: "/remediation", label: "Remédiation", icon: Wrench },
  { href: "/comparaisons", label: "Comparaisons", icon: GitCompareArrows },
  { href: "/rapports", label: "Rapports", icon: FileChartColumn },
  { href: "/assistant-ia", label: "Assistant IA", icon: Bot },
  { href: "/administration", label: "Administration", icon: Settings2 },
];

export const secondaryNavigation: NavigationItem[] = [
  { href: "/documentation", label: "Documentation", icon: ChartNoAxesCombined },
  { href: "/parametres", label: "Paramètres", icon: Settings2 },
];

export const allNavigation = [...primaryNavigation, ...secondaryNavigation];
