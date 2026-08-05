/**
 * Empreinte de déduplication d'un constat.
 *
 * Elle repose uniquement sur des champs stables — alias anonymisé de l'actif,
 * OID du test NVT, port et protocole — et jamais sur le titre, qui varie d'une
 * version de flux OpenVAS à l'autre. C'est cette empreinte qui permet de
 * rapprocher un scan initial et un scan de validation.
 *
 * Module partagé entre l'import et le script de peuplement : une divergence
 * entre les deux casserait silencieusement toute comparaison.
 */
export function computeFingerprint(
  assetAlias: string,
  nvtOid: string,
  port: string,
  protocol: string,
): string {
  return [assetAlias, nvtOid, port, protocol].join("|");
}
