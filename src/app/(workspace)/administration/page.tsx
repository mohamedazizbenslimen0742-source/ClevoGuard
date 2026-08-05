import { ShieldAlert } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AdministrationConsole } from "@/features/administration/administration-console";
import { canCurrentUser } from "@/server/auth/guards";
import { getProviderStatus } from "@/server/llm/registry";
import {
  listAuditEvents,
  listUsers,
} from "@/server/services/administration.service";

export default async function AdministrationPage() {
  /**
   * Le contrôle est répété ici uniquement pour présenter un état lisible plutôt
   * qu'une page d'erreur générique. Les services restent la barrière effective :
   * ils exigent `administration:read` et refusent l'accès même si cette
   * vérification venait à être retirée.
   */
  if (!(await canCurrentUser("administration:read"))) {
    return (
      <div className="space-y-7">
        <PageHeader
          description="Cette section est réservée aux administrateurs de la plateforme."
          eyebrow="Gouvernance"
          title="Administration"
        />
        <Card>
          <EmptyState
            description="Votre rôle ne permet pas de consulter les utilisateurs, le journal d’audit ni la configuration. Contactez un administrateur si vous avez besoin de ces informations."
            icon={ShieldAlert}
            title="Accès restreint"
          />
        </Card>
      </div>
    );
  }

  const [users, auditEvents, status] = await Promise.all([
    listUsers(),
    listAuditEvents(),
    // L etat du fournisseur est resolu cote serveur : la cle n atteint jamais
    // le navigateur, seul un indice masque est transmis.
    getProviderStatus(),
  ]);

  return (
    <AdministrationConsole
      auditEvents={auditEvents}
      llmStatus={{
        // Le fournisseur de démonstration est le seul à ne consommer aucun
        // modèle : c'est ce qui rend l'application utilisable sans clé.
        demonstrationMode: status.provider === "mock",
        fallbackReason: status.fallbackReason,
        keyHint: status.keyHint,
        lastCheckedAt: status.lastCheckedAt?.toISOString() ?? null,
        message: status.message,
        model: status.model,
        provider: status.provider,
        reachable: status.reachable,
      }}
      users={users}
    />
  );
}
