import { ScansList } from "@/features/scans/scans-list";
import { listAssets } from "@/server/services/asset.service";
import { listScans } from "@/server/services/scan.service";

export default async function ScansPage() {
  const [assets, scans] = await Promise.all([listAssets(), listScans()]);

  return <ScansList assets={assets} scans={scans} />;
}
