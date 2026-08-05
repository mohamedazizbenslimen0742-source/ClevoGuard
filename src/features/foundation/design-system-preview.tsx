import { Layers3 } from "lucide-react";

import { DesignSystemActions } from "@/features/foundation/design-system-actions";
import { PageHeader } from "@/components/layout/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SeverityBadge } from "@/components/ui/severity-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";

export function DesignSystemPreview() {
  return (
    <div className="space-y-7">
      <PageHeader
        description="Référence locale des composants, états et comportements créés pendant la Phase 1."
        eyebrow="Fondation UI"
        title="Documentation"
      />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Badges sémantiques</CardTitle>
            <CardDescription>
              Couleurs lisibles et cohérentes pour les sévérités et les statuts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <SeverityBadge severity="critical" />
              <SeverityBadge severity="high" />
              <SeverityBadge severity="medium" />
              <SeverityBadge severity="low" />
              <SeverityBadge severity="info" />
            </div>
            <div className="flex flex-wrap gap-2">
              <StatusBadge status="new" />
              <StatusBadge status="in_progress" />
              <StatusBadge status="fixed" />
              <StatusBadge status="accepted" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Feedback et actions</CardTitle>
            <CardDescription>
              Notifications, confirmation accessible et état désactivé.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DesignSystemActions />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Chargement</CardTitle>
            <CardDescription>
              Squelettes sobres pour préserver la stabilité de la mise en page.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-9 w-2/3" />
            <Skeleton className="h-20 w-full" />
          </CardContent>
        </Card>
        <Card>
          <EmptyState
            className="min-h-64"
            description="Un message contextualisé guidera l’analyste quand aucun résultat n’est disponible."
            icon={Layers3}
            title="État vide réutilisable"
          />
        </Card>
      </div>
    </div>
  );
}
