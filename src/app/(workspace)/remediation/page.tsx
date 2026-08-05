import { RemediationBoard } from "@/features/remediation/remediation-board";
import { canCurrentUser } from "@/server/auth/guards";
import { listAssets } from "@/server/services/asset.service";
import {
  listAssignableOwners,
  listRemediationTasks,
} from "@/server/services/remediation.service";

export default async function RemediationPage() {
  const [assets, tasks, owners, canWrite] = await Promise.all([
    listAssets(),
    listRemediationTasks(),
    listAssignableOwners(),
    // Masque les actions d'écriture pour un profil lecteur. L'autorisation
    // reste vérifiée côté serveur au moment de l'action.
    canCurrentUser("remediation:write"),
  ]);

  return (
    <RemediationBoard
      assets={assets}
      canWrite={canWrite}
      owners={owners}
      tasks={tasks}
    />
  );
}
