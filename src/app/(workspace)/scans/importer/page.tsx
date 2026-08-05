import { ImportWizard } from "@/features/scans/import-wizard";
import { listAssets } from "@/server/services/asset.service";

export default async function ImportScanPage() {
  const assets = await listAssets();

  return <ImportWizard assets={assets} />;
}
