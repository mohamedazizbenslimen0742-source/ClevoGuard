import { ReportsGallery } from "@/features/reports/reports-gallery";
import { canCurrentUser } from "@/server/auth/guards";
import {
  listReportComparisons,
  listReports,
  listReportScopes,
} from "@/server/services/report.service";

/**
 * Les données sont chargées côté serveur, où l'autorisation fait autorité.
 * `canGenerate` ne sert qu'à masquer une commande inutilisable : la permission
 * est revérifiée à l'exécution de chaque action.
 */
export default async function ReportsPage() {
  const [canGenerate, comparisons, reports, scopes] = await Promise.all([
    canCurrentUser("report:generate"),
    listReportComparisons(),
    listReports(),
    listReportScopes(),
  ]);

  return (
    <ReportsGallery
      canGenerate={canGenerate}
      comparisons={comparisons}
      reports={reports}
      scopes={scopes}
    />
  );
}
