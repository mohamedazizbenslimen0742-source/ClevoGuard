# Architecture

## Vue d'ensemble

ClevoGuard est une application Next.js (App Router) adossée à PostgreSQL. Elle
s'exécute sur un seul processus Node : il n'y a ni file d'attente, ni service
d'arrière-plan, ni dépendance à un fournisseur externe.

```text
Navigateur
    │  HTML + Server Actions (aucune clé, aucun secret)
    ▼
Proxy Edge (src/proxy.ts)          ── CSP à nonce, redirection de confort
    │
    ▼
Rendu serveur / Route Handlers     ── autorisation faisant autorité
    │
    ├── Services (src/server/services)      règles métier, transactions, audit
    ├── Modules purs (comparison, reports)  aucune dépendance à la base
    ├── Fournisseur LLM (src/server/llm)    mock · Ollama local · compatible OpenAI
    └── Prisma + PostgreSQL
```

## Le principe directeur

**Le navigateur n'est jamais une source d'autorité.** Il ne détient aucun
secret, aucun rôle, aucune permission. Il envoie des intentions ; le serveur
décide.

Cette règle explique la plupart des choix qui suivent, et notamment la
séparation entre le proxy de périphérie et le contrôle d'accès réel.

## Couches

### `src/proxy.ts` — périphérie

S'exécute sur le runtime Edge, sans accès à la base. Deux responsabilités :

1. **Émettre la politique de sécurité du contenu**, avec un nonce régénéré à
   chaque requête. C'est une responsabilité réelle : le nonce ne peut pas être
   défini statiquement dans la configuration.
2. **Rediriger un visiteur sans cookie** vers l'écran de connexion, par confort
   de navigation.

Le point 2 n'est **pas** un contrôle d'accès. Un cookie forgé franchit ce proxy
sans difficulté — et échoue systématiquement au contrôle serveur qui suit.

### `src/server/auth` — identité et autorisation

- `password.ts` — scrypt (`node:crypto`), empreinte autodescriptive.
- `session.ts` — jeton opaque, seul son condensé SHA-256 est stocké.
- `roles.ts` — matrice de permissions explicite, non hiérarchique.
- `guards.ts` — `requireUser`, `requirePermission` (pages, redirige) et
  `requireApiPermission` (routes, répond 401/403).
- `rate-limit.ts` — deux fenêtres complémentaires (voir `security.md`).

Le rôle est **relu en base à chaque requête**. Il n'est jamais lu depuis une
entrée navigateur, ni mis en cache entre deux requêtes.

### `src/server/services` — règles métier

Chaque service commence par exiger une permission, puis travaille dans les
limites de l'organisation de la session. Les mutations s'exécutent dans une
transaction Prisma qui écrit également l'événement d'audit : une action et sa
trace sont validées ou annulées ensemble.

### Modules purs

Trois familles de modules n'ont **aucune** dépendance à Prisma, à la requête
HTTP ou à la session :

| Module                        | Rôle                                                        |
| ----------------------------- | ----------------------------------------------------------- |
| `src/server/comparison/`      | Rapprochement de deux scans, compatibilité, score de risque |
| `src/server/reports/`         | Modèle de document, quatre constructeurs, rendu PDF         |
| `src/lib/security-headers.ts` | Construction de la CSP et des en-têtes constants            |

Ce n'est pas un choix esthétique. Il rend ces comportements démontrables sans
base de données, et il produit une garantie structurelle : les constructeurs de
rapport ne reçoivent que des libellés, jamais des lignes de base. Ils sont donc
**incapables** de divulguer un identifiant interne — ils n'en voient aucun.

### `src/server/llm` — abstraction de modèle

L'interface est volontairement étroite : une génération structurée et une
vérification de disponibilité. ClevoGuard n'expose pas de dialogue libre, il n'y
a donc aucune raison d'offrir une API de conversation.

Trois implémentations : `mock` (local, sans réseau), `ollama` (inférence
locale), `openai-compatible` (point d'accès distant). Une configuration
incomplète ne casse jamais l'application : elle bascule sur `mock` en
conservant la raison du repli, affichée dans l'administration.

### `src/server/openvas` — lecture des rapports

Analyse SAX en flux (`saxes`), sans aucune entrée/sortie : la résolution
d'entités externes est structurellement impossible. Voir `openvas-import.md`.

## Flux de données d'un import

```text
Fichier XML
   │ extension + type MIME contrôlés
   ▼
Analyse SAX en flux ── DOCTYPE refusé · profondeur bornée · plafond d'octets
   │
   ▼
Normalisation ── empreinte stable : alias_actif | OID_NVT | port | protocole
   │
   ▼
Anonymisation ── HMAC de recherche + chiffré AES-256-GCM
   │
   ▼
Aperçu (aucune écriture)   ←── l'utilisateur confirme ici
   │
   ▼
Transaction unique ── Scan + Finding + FindingOccurrence + AuditEvent
```

## Persistance

Prisma 7 avec l'adaptateur `@prisma/adapter-pg`. Le client est généré dans
`src/generated/prisma` (non versionné). Les migrations sont versionnées dans
`prisma/migrations`.

Deux conventions structurantes :

- **L'empreinte du constat** (`alias_actif | OID_NVT | port | protocole`)
  n'inclut jamais le titre, qui varie d'une version de flux OpenVAS à l'autre.
  `Finding` porte la vulnérabilité logique dédupliquée ; `FindingOccurrence`
  enregistre chaque observation dans un scan donné.
- **Les artefacts gelés.** Une comparaison et un rapport conservent le résultat
  calculé au moment où ils ont été produits. Régénérer un rapport crée une
  nouvelle ligne ; cela n'écrase jamais la précédente.

## Ce que l'architecture ne fait pas

- Pas de file d'attente : la génération de PDF et l'inférence sont synchrones.
- Pas de cache partagé : la limitation de débit est en mémoire de processus et
  n'est donc pas partagée entre instances.
- Pas de multi-tenance réelle : le modèle porte une `Organization`, mais un seul
  jeu de données est exploité.
