import { NextResponse, type NextRequest } from "next/server";

import { buildContentSecurityPolicy } from "@/lib/security-headers";
import { SESSION_COOKIE_NAME } from "@/lib/session-cookie";

/**
 * Politique de sécurité du contenu et redirection de confort.
 *
 * Ce proxy s'exécute sur le runtime Edge et n'a donc pas accès à la base de
 * données : il se contente de constater la présence d'un cookie. Il ne
 * constitue en aucun cas un contrôle d'accès. L'identité, le rôle et les
 * permissions sont établis côté Node par `requireUser` / `requirePermission`,
 * qui relisent la session en base à chaque requête. Un cookie forgé franchit
 * donc ce proxy mais échoue systématiquement au contrôle serveur.
 *
 * Il porte en revanche une responsabilité réelle : émettre la CSP. Celle-ci
 * repose sur un nonce régénéré à chaque requête, ce qui interdit de la définir
 * statiquement dans la configuration.
 */

/** Nonce imprévisible, à partir de la Web Crypto disponible sur Edge. */
function createNonce(): string {
  return btoa(crypto.randomUUID());
}

export function proxy(request: NextRequest): NextResponse {
  const nonce = createNonce();
  const policy = buildContentSecurityPolicy({
    isDevelopment: process.env.NODE_ENV !== "production",
    nonce,
  });

  /*
   * Next.js lit le nonce dans l'en-tête CSP de la requête entrante pour en
   * marquer ses propres scripts. Sans cette propagation, le script d'amorçage
   * serait rejeté par la politique que nous venons d'écrire.
   */
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", policy);

  const withPolicy = (response: NextResponse): NextResponse => {
    response.headers.set("Content-Security-Policy", policy);

    return response;
  };

  const { pathname, search } = request.nextUrl;

  /*
   * La page de connexion traverse ce proxy pour recevoir la CSP, mais ne doit
   * évidemment pas être redirigée vers elle-même.
   */
  if (pathname === "/connexion" || request.cookies.has(SESSION_COOKIE_NAME)) {
    return withPolicy(
      NextResponse.next({ request: { headers: requestHeaders } }),
    );
  }

  const target = request.nextUrl.clone();

  target.pathname = "/connexion";
  target.search = "";

  if (pathname !== "/") {
    target.searchParams.set("next", `${pathname}${search}`);
  }

  return withPolicy(NextResponse.redirect(target));
}

export const config = {
  matcher: [
    /**
     * Toutes les routes de page, y compris l'écran de connexion — lequel a
     * besoin de la CSP au même titre que les autres.
     *
     * Les routes d'API restent exclues : une redirection y serait illisible
     * pour un client HTTP, et une CSP n'a pas de sens sur une réponse JSON.
     * Elles appliquent elles-mêmes le contrôle d'accès et répondent 401 ou 403.
     * Les en-têtes de sécurité constants les couvrent via la configuration.
     */
    "/((?!api|_next/static|_next/image|favicon.ico|brand/|.*\\.svg$).*)",
  ],
};
