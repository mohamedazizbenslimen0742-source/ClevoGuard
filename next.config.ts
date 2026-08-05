import type { NextConfig } from "next";

import { validateEnv } from "./src/config/env";
import { staticSecurityHeaders } from "./src/lib/security-headers";

validateEnv(process.env);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  /**
   * En-têtes constants appliqués à toutes les routes, pages comme API.
   *
   * La politique de sécurité du contenu n'est délibérément pas définie ici :
   * elle porte un nonce régénéré à chaque requête et relève donc du proxy.
   */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: staticSecurityHeaders(process.env.NODE_ENV === "production"),
      },
    ];
  },
  /**
   * Le moteur PDF est chargé tel quel par Node plutôt qu'empaqueté : il embarque
   * ses propres métriques de police et résout des ressources à l'exécution, ce
   * que la transformation du bundler casserait.
   */
  serverExternalPackages: ["@react-pdf/renderer"],
};

export default nextConfig;
