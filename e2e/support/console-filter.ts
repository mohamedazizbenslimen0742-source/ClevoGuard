/**
 * Le serveur de développement de Next.js ouvre une connexion WebSocket pour le
 * rechargement à chaud. Sa rupture est un bruit d'infrastructure, sans rapport
 * avec l'application : elle est écartée afin que l'assertion sur la console
 * continue de ne signaler que de véritables erreurs applicatives.
 *
 * Ce module vit hors des fichiers de test : Playwright interdit qu'un test en
 * importe un autre.
 */
export function isApplicationError(message: string): boolean {
  return !message.includes("_next/webpack-hmr");
}
