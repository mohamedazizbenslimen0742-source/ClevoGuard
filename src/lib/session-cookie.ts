/**
 * Nom du cookie de session.
 *
 * Isolé dans un module sans dépendance serveur car il est lu à la fois par le
 * middleware, qui s'exécute sur le runtime Edge, et par la couche de session
 * côté Node. Le middleware ne peut pas importer un module marqué `server-only`.
 */
export const SESSION_COOKIE_NAME = "clevoguard_session";
