/**
 * En-têtes de sécurité de la réponse HTTP.
 *
 * Module volontairement pur : aucune dépendance à Node, ce qui le rend
 * utilisable depuis le runtime Edge du proxy, et vérifiable sans démarrer
 * l'application.
 *
 * La politique de sécurité du contenu (CSP) est construite autour d'un nonce
 * régénéré à chaque requête. C'est la seule forme de CSP réellement utile ici :
 * une politique reposant sur `'unsafe-inline'` pour les scripts n'offrirait
 * aucune protection contre l'injection, puisque c'est précisément le vecteur
 * qu'elle prétend bloquer.
 */

export interface CspOptions {
  /** Le développement exige `'unsafe-eval'` pour le rechargement à chaud. */
  isDevelopment: boolean;
  nonce: string;
}

export function buildContentSecurityPolicy({
  isDevelopment,
  nonce,
}: CspOptions): string {
  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    /*
     * `strict-dynamic` autorise un script déjà approuvé à charger ses propres
     * dépendances. Sans lui, le découpage en fragments de Next.js serait
     * bloqué : seul le script d'amorçage porte le nonce.
     */
    "'strict-dynamic'",
    ...(isDevelopment ? ["'unsafe-eval'"] : []),
  ];

  const directives: Array<[string, string[]]> = [
    ["default-src", ["'self'"]],
    ["script-src", scriptSources],
    /*
     * Les styles en ligne restent tolérés. Radix positionne ses surfaces
     * flottantes par attribut `style`, et Next.js insère des styles critiques
     * lors du rendu serveur. Un style injecté ne permet pas l'exécution de
     * code ; le risque résiduel est le maquillage d'interface, sans commune
     * mesure avec celui d'un script arbitraire.
     */
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", ["'self'", "data:", "blob:"]],
    ["font-src", ["'self'"]],
    /* Aucun appel sortant : l'inférence locale passe par le serveur. */
    ["connect-src", ["'self'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
    ["frame-src", ["'none'"]],
    ["worker-src", ["'self'", "blob:"]],
    ["manifest-src", ["'self'"]],
  ];

  const policy = directives
    .map(([directive, sources]) => `${directive} ${sources.join(" ")}`)
    .join("; ");

  // En production seulement : imposer HTTPS casserait le développement local.
  return isDevelopment ? policy : `${policy}; upgrade-insecure-requests`;
}

export interface SecurityHeader {
  key: string;
  value: string;
}

/**
 * En-têtes constants, appliqués à toutes les routes — pages comme API.
 *
 * La CSP n'y figure pas : elle porte un nonce et doit donc être émise par le
 * proxy, requête par requête. Émettre deux en-têtes CSP ferait appliquer leur
 * intersection par le navigateur, ce qui casserait l'application de façon
 * difficile à diagnostiquer.
 */
export function staticSecurityHeaders(isProduction: boolean): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    /* Redondant avec `frame-ancestors`, conservé pour les navigateurs anciens. */
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: [
        "accelerometer=()",
        "camera=()",
        "geolocation=()",
        "gyroscope=()",
        "magnetometer=()",
        "microphone=()",
        "payment=()",
        "usb=()",
      ].join(", "),
    },
    /* Une plateforme de sécurité n'a pas à alimenter de moteur de recherche. */
    { key: "X-Robots-Tag", value: "noindex, nofollow" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  ];

  if (isProduction) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }

  return headers;
}
