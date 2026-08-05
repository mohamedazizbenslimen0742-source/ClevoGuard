import { ComparisonWorkspace } from "@/features/comparisons/comparison-workspace";
import { canCurrentUser } from "@/server/auth/guards";
import {
  getLatestComparison,
  listComparableScans,
} from "@/server/services/comparison.service";

export default async function ComparisonsPage() {
  const [scans, comparison, canCompare] = await Promise.all([
    listComparableScans(),
    // La dernière comparaison enregistrée est réaffichée telle qu'elle a été
    // calculée : un historique consulté ne doit pas changer sous les yeux.
    getLatestComparison(),
    canCurrentUser("remediation:write"),
  ]);

  return (
    <ComparisonWorkspace
      canCompare={canCompare}
      initialComparison={comparison}
      scans={scans}
    />
  );
}
