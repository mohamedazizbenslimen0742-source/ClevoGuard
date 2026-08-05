# Déploiement

> ClevoGuard a été construit et vérifié comme une application de démonstration.
> Ce guide décrit ce qu'exigerait une mise en service réelle, y compris ce qui
> **manque** pour l'envisager sereinement.

## Prérequis

- Node 22 ou ultérieur
- PostgreSQL 17
- **HTTPS obligatoire** (voir plus bas)

## Construire

```bash
bun install --frozen-lockfile
bun run db:generate
bun run db:migrate:deploy     # applique les migrations, n'en crée aucune
bun run build
bun run start
```

`db:migrate:deploy` est la commande de production : contrairement à
`db:migrate`, elle n'invente pas de migration et échoue si le schéma a dérivé.

## HTTPS n'est pas optionnel

Le cookie de session porte l'attribut `Secure` dès que `NODE_ENV=production`.
**Les navigateurs refusent un cookie `Secure` transmis en clair.** Servir
l'application en production sur `http://` produit donc une application où la
connexion paraît réussir mais où aucune session ne persiste : toutes les
requêtes authentifiées répondent 401.

C'est un comportement voulu, et le symptôme est déroutant si l'on n'en connaît
pas la cause. Placer un terminateur TLS devant l'application.

## Variables d'environnement

Voir `environment.md`. Le minimum en production :

```bash
NODE_ENV=production
DATABASE_URL=postgresql://…
SESSION_SECRET=…            # ≥ 32 caractères, généré aléatoirement
ANONYMIZATION_SECRET=…      # ≥ 32 caractères, distinct du précédent
NEXT_PUBLIC_APP_URL=https://…
```

Aucune variable `SEED_*` ne doit être définie. Le seed refuse de s'exécuter avec
`NODE_ENV=production` sans `ALLOW_DESTRUCTIVE_SEED=1` — ne définissez jamais
cette variable sur un environnement portant des données réelles.

## Derrière un proxy inverse

L'origine est déduite de `x-forwarded-for`. **Cet en-tête est cru sur parole.**
Le proxy doit donc le réécrire lui-même et refuser celui du client ; à défaut,
un attaquant falsifie son origine et contourne la limitation de débit.

Les en-têtes de sécurité sont émis par l'application. Si le proxy en ajoute
d'autres, veillez à ne pas émettre **deux** `Content-Security-Policy` : le
navigateur appliquerait leur intersection, ce qui casse le rendu sans message
clair.

## Sauvegardes

La base contient tout : constats, correspondances d'anonymisation, rapports
PDF, journal d'audit.

```bash
pg_dump --format=custom --file=clevoguard.dump "$DATABASE_URL"
```

Une sauvegarde de la base **sans** `ANONYMIZATION_SECRET` est inexploitable pour
retrouver les valeurs d'origine. Conservez le secret séparément — et sachez que
le perdre rend les correspondances définitivement illisibles.

## Dimensionnement

| Charge                                | Observation                                             |
| ------------------------------------- | ------------------------------------------------------- |
| Génération d'un PDF                   | Synchrone, quelques centaines de ms à quelques secondes |
| Rapport technique de 250 constats     | 75 fiches détaillées, sommaire exhaustif                |
| Inférence locale (Ollama, processeur) | ~80 s par analyse                                       |
| PDF stocké                            | 40 à 150 ko en base                                     |

La génération de PDF et l'inférence occupent le processus. Sous charge réelle,
elles mériteraient une file d'attente — voir `roadmap.md`.

## Ce qui manque pour une vraie production

Sans détour :

- **Pas de conteneur applicatif** ni de manifeste de déploiement fournis.
- **Pas de sonde de vivacité** ni de point de contrôle de santé.
- **Limitation de débit en mémoire de processus** : derrière plusieurs
  répliques, chaque instance applique son propre compteur et les plafonds se
  multiplient d'autant.
- **Pas de rotation de secrets**, pas d'intégration à un coffre.
- **Pas de télémétrie** : ni traces, ni métriques.
- **Pas de politique de purge** appliquée : `AuditEvent` et `GeneratedReport`
  croissent sans limite.
- **Une seule organisation** est réellement exploitée, bien que le modèle la
  porte.
