# ClevoGuard

Plateforme de gestion des vulnérabilités pour les équipes SOC et Blue Team.
Interface entièrement en français.

ClevoGuard importe des rapports OpenVAS/Greenbone, anonymise les données
sensibles, suit la remédiation, compare un scan initial à un scan de validation,
et produit des rapports PDF prêts à être transmis. Une assistance par modèle de
langage est disponible — **et l'application fonctionne pleinement sans aucune
clé d'API**.

## Démarrage

Prérequis : Docker et Bun.

```bash
bun install
copy .env.example .env.local        # variables de l'application
copy .env.example .env              # variables de la CLI Prisma

bun run db:up                       # PostgreSQL sur le port hôte 5433
bun run db:migrate
bun run db:generate
bun run db:seed
bun run dev
```

Puis ouvrir [http://localhost:3000](http://localhost:3000).

Trois variables sont obligatoires : `DATABASE_URL`, `SESSION_SECRET` et
`ANONYMIZATION_SECRET` (32 caractères minimum chacun). L'application refuse de
démarrer si elles manquent, plutôt que de fonctionner à moitié configurée.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

### Comptes de démonstration

Les mots de passe proviennent **exclusivement** des variables
`SEED_ADMIN_PASSWORD`, `SEED_ANALYST_PASSWORD` et `SEED_VIEWER_PASSWORD`. Aucun
n'est écrit dans le dépôt ; à défaut, le seed en génère un aléatoirement et
l'affiche une seule fois.

| Compte                              | Rôle    |
| ----------------------------------- | ------- |
| `nora.benali@demo.clevoguard.fr`    | ADMIN   |
| `marc.dubois@demo.clevoguard.fr`    | ANALYST |
| `claire.bernard@demo.clevoguard.fr` | VIEWER  |

Ces comptes sont réservés au développement.

## Fonctionnalités

| Domaine            | Ce qui est en place                                                                                               |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| **Import OpenVAS** | Assistant en 5 étapes, analyse SAX protégée contre XXE, anonymisation avant écriture, aperçu avant enregistrement |
| **Inventaire**     | Actifs, criticité, score de risque, services exposés                                                              |
| **Vulnérabilités** | Déduplication par empreinte stable, filtres, détail complet                                                       |
| **Remédiation**    | Tâches, propriétaire, échéance, 7 statuts, commentaires, historique, vues tableau et Kanban                       |
| **Comparaison**    | Scan initial contre validation : corrigés, persistants, nouveaux, taux, évolution du risque                       |
| **Rapports PDF**   | 4 documents composés côté serveur, aperçu fidèle, historique, téléchargement, régénération                        |
| **Assistance IA**  | 7 actions prédéfinies, charge anonymisée, sortie validée, mode démonstration sans clé                             |
| **Gouvernance**    | Rôles, journal d'audit, contrôle d'accès côté serveur                                                             |

## Documentation

| Guide                                             | Contenu                                                      |
| ------------------------------------------------- | ------------------------------------------------------------ |
| [Architecture](docs/architecture.md)              | Couches, flux de données, décisions et leurs raisons         |
| [Base de données](docs/database.md)               | PostgreSQL, migrations, modèle, jeu de démonstration         |
| [Variables d'environnement](docs/environment.md)  | Chaque variable, sa contrainte, son rôle                     |
| [Import OpenVAS](docs/openvas-import.md)          | Assistant, protections XML, anonymisation, déduplication     |
| [Configuration du LLM](docs/llm-configuration.md) | Les trois fournisseurs, mode démonstration, garanties        |
| [Sécurité](docs/security.md)                      | Modèle de menace, contrôles, **et ce qui n'est pas couvert** |
| [Tests](docs/testing.md)                          | Les deux niveaux, commandes, principes, pièges               |
| [Déploiement](docs/deployment.md)                 | Build, HTTPS, proxy inverse, sauvegardes, manques            |
| [Dépannage](docs/troubleshooting.md)              | Pannes courantes et remèdes                                  |
| [Limites et suites](docs/roadmap.md)              | Limites connues, améliorations recommandées                  |

Une synthèse de reprise figure dans [HANDOFF.md](HANDOFF.md).

## Architecture en bref

Next.js (App Router) et PostgreSQL, sur un seul processus Node. Aucune file
d'attente, aucun service d'arrière-plan, aucune dépendance externe obligatoire.

```text
src/
├── app/                  Routes, pages, Route Handlers
├── components/           Primitives et mise en page
├── domain/types.ts       Contrat de données de l'interface
├── features/             Fonctionnalités et Server Actions
├── server/
│   ├── auth/             Mots de passe, sessions, rôles, limitation de débit
│   ├── anonymization/    Détection, chiffrement, attribution d'alias
│   ├── comparison/       Rapprochement, compatibilité, risque (purs)
│   ├── llm/              Fournisseurs, gabarits, expurgation, validation
│   ├── openvas/          Analyse XML, normalisation, empreinte
│   ├── reports/          Modèle de document, constructeurs, rendu PDF
│   ├── services/         Règles métier, autorisation, audit
│   └── validation/       Schémas Zod
└── proxy.ts              CSP à nonce, redirection de confort
```

**Le navigateur n'est jamais une source d'autorité.** Il ne détient aucun
secret, aucun rôle, aucune permission. `proxy.ts` ne vérifie que la présence
d'un cookie, pour le confort de navigation ; l'identité et les permissions sont
établies côté Node, relues en base à chaque requête.

## Vérification

```bash
bun run format:check
bun run lint
bun run typecheck
bun run test:coverage
bun run build
bun run audit:bundle      # cherche vos secrets réels dans le paquet livré
bun run audit:deps
bun run test:e2e
```

## Licence et portée

Projet de démonstration. Les données du jeu d'exemple sont entièrement fictives.
Voir [docs/deployment.md](docs/deployment.md) pour ce qu'exigerait une mise en
service réelle, et [docs/roadmap.md](docs/roadmap.md) pour les limites connues.
