import { AssetsExplorer } from "@/features/assets/assets-explorer";
import { listAssets } from "@/server/services/asset.service";
import { listVulnerabilities } from "@/server/services/finding.service";

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ asset?: string }>;
}) {
  const [{ asset }, assets, vulnerabilities] = await Promise.all([
    searchParams,
    listAssets(),
    listVulnerabilities(),
  ]);

  return (
    <AssetsExplorer
      assets={assets}
      initialAssetId={asset}
      vulnerabilities={vulnerabilities}
    />
  );
}
