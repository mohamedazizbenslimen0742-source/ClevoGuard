import { VulnerabilityList } from "@/features/vulnerabilities/vulnerability-list";
import { listAssets } from "@/server/services/asset.service";
import { listVulnerabilities } from "@/server/services/finding.service";

export default async function VulnerabilitiesPage() {
  const [assets, vulnerabilities] = await Promise.all([
    listAssets(),
    listVulnerabilities(),
  ]);

  return (
    <VulnerabilityList assets={assets} vulnerabilities={vulnerabilities} />
  );
}
