import { SlidersHorizontal } from "lucide-react";

import { PagePlaceholder } from "@/features/foundation/page-placeholder";

export default function SettingsPage() {
  return (
    <PagePlaceholder
      description="Adaptez l’expérience ClevoGuard à votre environnement."
      icon={SlidersHorizontal}
      nextStep="Les préférences persistantes seront disponibles quand l’identité utilisateur sera en place."
      title="Paramètres"
    />
  );
}
