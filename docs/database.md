# Base de données

PostgreSQL 17, exécuté par Docker Compose. Prisma 7 assure l'accès et les
migrations, via l'adaptateur `@prisma/adapter-pg`.

## Mise en route

```bash
bun run db:up          # démarre PostgreSQL (port hôte 5433)
bun run db:migrate     # applique les migrations
bun run db:generate    # génère le client Prisma
bun run db:seed        # jeu de démonstration
```

> **Le port hôte est 5433**, et non 5432. Ce décalage est délibéré : il évite le
> conflit avec une installation PostgreSQL native qui occuperait déjà le port
> standard. Si vous modifiez `POSTGRES_PORT`, alignez `DATABASE_URL`.

## Commandes

| Commande                    | Effet                                            |
| --------------------------- | ------------------------------------------------ |
| `bun run db:up` / `db:down` | Démarre / arrête le conteneur                    |
| `bun run db:migrate`        | Crée et applique une migration en développement  |
| `bun run db:migrate:deploy` | Applique les migrations existantes (production)  |
| `bun run db:generate`       | Régénère le client après un changement de schéma |
| `bun run db:seed`           | Peuple le jeu de démonstration (idempotent)      |
| `bun run db:reset`          | **Détruit** la base et rejoue tout               |
| `bun run db:studio`         | Ouvre l'explorateur Prisma                       |

`db:reset` supprime toutes les données sans confirmation. Elle n'a sa place
qu'en développement.

## Le modèle

16 modèles, 18 énumérations. Les entités structurantes :

| Modèle                                  | Rôle                                                 |
| --------------------------------------- | ---------------------------------------------------- |
| `Organization`                          | Racine de cloisonnement ; toute requête y est bornée |
| `User`                                  | Identité, rôle, verrouillage progressif              |
| `Session`                               | Jeton opaque — seul le condensé SHA-256 est stocké   |
| `Asset`                                 | Actif surveillé, avec ses alias d'anonymisation      |
| `Scan`                                  | Import d'un rapport OpenVAS                          |
| `Finding`                               | Vulnérabilité **logique**, dédupliquée par empreinte |
| `FindingOccurrence`                     | Observation d'un constat dans un scan donné          |
| `RemediationTask`                       | Tâche de correction — au plus une par constat        |
| `RemediationStatusChange`               | Historique des changements de statut                 |
| `ScanComparison` / `ScanComparisonItem` | Résultat de comparaison **figé**                     |
| `GeneratedReport`                       | Rapport PDF **figé** : instantané + octets livrés    |
| `AnonymizationMapping`                  | HMAC de recherche + chiffré AES-256-GCM              |
| `AiAnalysis`                            | Analyse assistée par IA et son état de relecture     |
| `AuditEvent`                            | Journal d'activité                                   |

### Deux conventions à connaître

**L'empreinte du constat** vaut `alias_actif | OID_NVT | port | protocole`. Le
titre en est délibérément exclu : il varie d'une version de flux OpenVAS à
l'autre. C'est cette empreinte qui permet de reconnaître un même constat entre
un scan initial et un scan de validation.

**Les artefacts gelés.** `ScanComparison` et `GeneratedReport` conservent le
résultat produit au moment du calcul. Un rapport déjà diffusé ne peut pas
changer de contenu : le régénérer ajoute une ligne, il n'en modifie aucune.

## Le jeu de démonstration

Le seed est **idempotent** : il peut être relancé sans dupliquer de données. Il
retire au passage les scans, constats et rapports produits par l'usage, afin que
l'état de départ soit reproductible.

Les chiffres ne sont pas codés en dur : ils sont **calculés** à partir du
scénario. La comparaison amorcée par le seed appelle d'ailleurs l'algorithme de
production, de sorte qu'un recalcul depuis l'interface donne exactement les
mêmes valeurs.

| Indicateur          | Valeur                                      |
| ------------------- | ------------------------------------------- |
| Constats            | 89, dont 32 ouverts et 57 corrigés          |
| Critiques ouverts   | 3                                           |
| Taux de remédiation | 64 %                                        |
| Comparaison VPS-173 | 12 corrigées · 9 persistantes · 3 nouvelles |

## Accéder aux données

```bash
bun run db:studio                       # explorateur graphique
docker compose exec postgres psql -U clevoguard -d clevoguard
```
