import { Overview } from "@/features/foundation/overview";
import { listAssets } from "@/server/services/asset.service";
import {
  getDashboardMetrics,
  getRemediationTrend,
  getSeverityDistribution,
} from "@/server/services/dashboard.service";
import { listVulnerabilities } from "@/server/services/finding.service";
import { listRemediationTasks } from "@/server/services/remediation.service";
import { listScans } from "@/server/services/scan.service";

export default async function OverviewPage() {
  const [
    assets,
    metrics,
    severityDistribution,
    trend,
    scans,
    tasks,
    vulnerabilities,
  ] = await Promise.all([
    listAssets(),
    getDashboardMetrics(),
    getSeverityDistribution(),
    getRemediationTrend(),
    listScans(),
    listRemediationTasks(),
    listVulnerabilities(),
  ]);

  return (
    <Overview
      assets={assets}
      metrics={metrics}
      scans={scans}
      severityDistribution={severityDistribution}
      tasks={tasks}
      trend={trend}
      vulnerabilities={vulnerabilities}
    />
  );
}
