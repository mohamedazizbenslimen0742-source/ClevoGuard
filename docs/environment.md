# Variables d'environnement

Deux fichiers sont attendus, tous deux issus de `.env.example` :

| Fichier      | Lu par                                   |
| ------------ | ---------------------------------------- |
| `.env.local` | L'application Next.js                    |
| `.env`       | La CLI Prisma (migrations, seed, studio) |

Les valeurs sont validées au démarrage par Zod (`src/config/server-env.ts`).
Une variable obligatoire absente ou trop courte **arrête l'application** avec un
message explicite — plutôt que de la laisser démarrer dans un état à moitié
configuré.

## Obligatoires

| Variable               | Contrainte          | Rôle                                                             |
| ---------------------- | ------------------- | ---------------------------------------------------------------- |
| `DATABASE_URL`         | non vide            | Chaîne de connexion PostgreSQL                                   |
| `SESSION_SECRET`       | **≥ 32 caractères** | Signature des empreintes de session et pseudonymisation          |
| `ANONYMIZATION_SECRET` | **≥ 32 caractères** | HMAC de recherche et chiffrement AES-256-GCM des correspondances |

Générer un secret :

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

> Les deux secrets doivent différer. Changer `ANONYMIZATION_SECRET` rend
> illisibles les correspondances d'anonymisation déjà enregistrées : les alias
> existants ne pourront plus être rapprochés d'une valeur d'origine.

## Facultatives — modèle de langage

Aucune n'est requise. Sans configuration, ClevoGuard fonctionne en **mode
démonstration** (voir `llm-configuration.md`).

| Variable          | Défaut                   | Rôle                                                           |
| ----------------- | ------------------------ | -------------------------------------------------------------- |
| `LLM_PROVIDER`    | `mock`                   | `mock`, `ollama` ou `openai-compatible`                        |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Point d'accès Ollama                                           |
| `OLLAMA_MODEL`    | `qwen2.5:7b-instruct`    | Modèle local                                                   |
| `LLM_API_KEY`     | —                        | Clé du fournisseur distant. **Jamais transmise au navigateur** |
| `LLM_BASE_URL`    | —                        | Point d'accès distant compatible OpenAI                        |
| `LLM_MODEL`       | —                        | Nom du modèle distant                                          |

Si `openai-compatible` est sélectionné sans `LLM_API_KEY`, `LLM_BASE_URL` ou
`LLM_MODEL`, l'application **ne tombe pas en panne** : elle bascule sur le
fournisseur de démonstration et affiche la raison du repli dans
l'administration.

## Facultatives — divers

| Variable                   | Défaut                  | Rôle                                  |
| -------------------------- | ----------------------- | ------------------------------------- |
| `NEXT_PUBLIC_APP_URL`      | `http://localhost:3000` | Seule variable exposée au navigateur  |
| `OPENVAS_MAX_UPLOAD_BYTES` | `52428800` (50 Mo)      | Plafond de téléversement d'un rapport |

`NEXT_PUBLIC_APP_URL` est publique **par construction** : tout ce qui porte le
préfixe `NEXT_PUBLIC_` est intégré au paquet JavaScript. N'y placez jamais autre
chose qu'une URL.

## Développement uniquement — comptes de démonstration

| Variable                                       | Rôle                  |
| ---------------------------------------------- | --------------------- |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`     | Compte administrateur |
| `SEED_ANALYST_EMAIL` / `SEED_ANALYST_PASSWORD` | Compte analyste       |
| `SEED_VIEWER_EMAIL` / `SEED_VIEWER_PASSWORD`   | Compte lecteur        |

Aucun mot de passe n'est écrit dans le dépôt. Si une variable est absente, le
seed génère une valeur aléatoire et l'affiche **une seule fois** dans la
console.

Ces comptes ne doivent jamais être déployés. Le seed refuse d'ailleurs de
s'exécuter avec `NODE_ENV=production` sans `ALLOW_DESTRUCTIVE_SEED=1`.

## Vérifier qu'aucun secret ne fuit

```bash
bun run build
bun run audit:bundle
```

Le script recherche dans `.next/static` les **valeurs réelles** de vos secrets,
et non des noms de variables : renommer `LLM_API_KEY` ne permettrait pas d'y
échapper. Il repère en outre les formes de clés connues (OpenAI, Anthropic,
Google, PEM, URL PostgreSQL avec identifiants).
