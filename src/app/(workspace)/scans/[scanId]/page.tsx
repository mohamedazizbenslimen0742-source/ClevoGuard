import { notFound } from "next/navigation";

import { ScanDetail } from "@/features/scans/scan-detail";
import { listAssets } from "@/server/services/asset.service";
import { getScanById } from "@/server/services/scan.service";

export default async function ScanDetailPage({
  params,
}: {
  params: Promise<{ scanId: string }>;
}) {
  const { scanId } = await params;
  const [scan, assets] = await Promise.all([getScanById(scanId), listAssets()]);

  if (!scan) notFound();

  return <ScanDetail assets={assets} scan={scan} />;
}
