# ClevoGuard — synthèse de reprise

## Ce que fait l'application

Plateforme de gestion des vulnérabilités pour équipes SOC et Blue Team,
entièrement en français.

| Domaine            | Capacité                                                                                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Import OpenVAS** | Assistant en 5 étapes. Analyse SAX en flux, protégée contre XXE. Anonymisation appliquée **avant** toute écriture, avec aperçu préalable. Déduplication par empreinte stable. |
| **Inventaire**     | Actifs, criticité, score de risque, services exposés.                                                                                                                         |
| **Vulnérabilités** | Constats dédupliqués, filtres, détail complet avec preuve et solution.                                                                                                        |
| **Remédiation**    | Tâches issues d'un constat, propriétaire, échéance, 7 statuts, commentaires, historique des changements. Vues tableau et Kanban.                                              |
| **Comparaison**    | Scan initial contre scan de validation : corrigés, persistants, nouveaux, taux de remédiation, évolution du risque. Résultat **figé**.                                        |
| **Rapports PDF**   | 4 documents composés côté serveur. Aperçu fidèle, historique, téléchargement, régénération. Artefacts **figés**.                                                              |
| **Assistance IA**  | 7 actions prédéfinies, jamais de dialogue libre. Charge anonymisée, sortie validée. **Fonctionne sans clé.**                                                                  |
| **Gouvernance**    | 3 rôles, journal d'audit, autorisation côté serveur.                                                                                                                          |

## Architecture

Next.js (App Router) + PostgreSQL, un seul processus Node. Ni file d'attente, ni
service d'arrière-plan, ni dépendance externe obligatoire.

**Le principe directeur : le navigateur n'est jamais une source d'autorité.** Il
ne détient aucun secret, aucun rôle, aucune permission. `src/proxy.ts` (Edge)
émet la CSP et redirige par confort ; l'identité et les permissions sont
établies côté Node, **relues en base à chaque requête**.

Trois familles de modules sont **purs** — sans Prisma, sans requête, sans
session : `server/comparison`, `server/reports`, `lib/security-headers`. Cela
rend leur comportement démontrable sans base de données, et produit une garantie
structurelle : les constructeurs de rapport ne reçoivent que des libellés, donc
ils sont **incapables** de divulguer un identifiant interne.

Détail : [docs/architecture.md](docs/architecture.md).

## Démarrer

```bash
bun install
copy .env.example .env.local
copy .env.example .env

bun run db:up          # PostgreSQL, port hôte 5433
bun run db:migrate
bun run db:generate
bun run db:seed
bun run dev            # http://localhost:3000
```

Trois variables obligatoires : `DATABASE_URL`, `SESSION_SECRET`,
`ANONYMIZATION_SECRET` (≥ 32 caractères). L'application refuse de démarrer si
elles manquent.

## Identifiants de démonstration

Les mots de passe viennent des variables `SEED_*_PASSWORD` — **aucun n'est dans
le dépôt**. À défaut, le seed en génère un et l'affiche une seule fois.

| Compte                              | Rôle    | Peut                                  |
| ----------------------------------- | ------- | ------------------------------------- |
| `nora.benali@demo.clevoguard.fr`    | ADMIN   | Tout, y compris l'administration      |
| `marc.dubois@demo.clevoguard.fr`    | ANALYST | Importer, remédier, générer, analyser |
| `claire.bernard@demo.clevoguard.fr` | VIEWER  | Consulter et télécharger uniquement   |

## Scénario de démonstration

Compter environ 10 minutes. Pour une démonstration fluide, mettre
`LLM_PROVIDER=mock` : les analyses sont **immédiates** au lieu de ~80 s.

1. **Se connecter** en administrateur.
2. **Tableau de bord** — risque global, répartition par sévérité, tendance.
3. **Importer** un rapport : `/scans/importer` → « Utiliser le fichier de
   démonstration ». À l'étape Confidentialité, montrer `10.10.20.11` remplacé
   par `HOST-001` — **aucune écriture n'a encore eu lieu**.
4. **Vulnérabilités** — rechercher `CVE-2024-6387`, ouvrir le constat.
5. **Assistant IA** — « Expliquer simplement ». Montrer le badge de fournisseur
   et l'avertissement de validation humaine.
6. **Remédiation** — changer un statut, montrer l'historique.
7. **Comparaisons** — Scan initial VPS-173 → Validation VPS-173 : **12
   corrigées · 9 persistantes · 3 nouvelles**, taux 57 %.
8. **Rapports** — prévisualiser, générer, télécharger le PDF. Montrer que
   régénérer **ajoute** une entrée sans écraser l'ancienne.
9. **Administration** — journal d'audit ; onglet Fournisseur LLM : seul un
   indice masqué de la clé est affiché.
10. **Se déconnecter**, puis tenter `/actifs` : redirection.

Argument à souligner : les chiffres du jeu de démonstration ne sont pas codés en
dur. Ils sont calculés, et le seed appelle l'algorithme de production —
recalculer depuis l'interface donne exactement les mêmes valeurs.

## Tests — résultats réels

Dernière exécution complète :

| Contrôle        | Résultat                                                 |
| --------------- | -------------------------------------------------------- |
| `format:check`  | ✅ conforme                                              |
| `lint`          | ✅ 0 avertissement (`--max-warnings=0`)                  |
| `typecheck`     | ✅ 0 erreur                                              |
| `test:coverage` | ✅ **245 tests**, 31 fichiers                            |
| Couverture      | 95,04 % instructions · 84,36 % branches · 96,14 % lignes |
| `build`         | ✅ compilé                                               |
| `audit:bundle`  | ✅ 39 fichiers analysés, **0 secret détecté**            |
| `audit:deps`    | ✅ **0 vulnérabilité**                                   |
| `test:e2e`      | ✅ **145 passés**, 0 échec, 2 ignorés                    |

Les scénarios bout en bout couvrent : parcours complet en 13 étapes, séparation
des rôles, en-têtes et CSP, traversée de chemin, isolation des secrets,
limitation de débit, **WCAG 2.1 A/AA sur 11 écrans en 2 résolutions**, et
débordement à 320/768/1440/1920 px.

## Défauts corrigés pendant l'audit

Quatre défauts réels, invisibles sans les contrôles automatisés :

| Défaut                                                                                                                                                                                                      | Gravité |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **Pulvérisation de mots de passe non freinée.** La clé de limitation combinait origine et adresse e-mail : changer d'adresse ouvrait un compteur neuf. Un commentaire du code affirmait pourtant l'inverse. | Élevée  |
| **Aucun en-tête de sécurité.** Ni CSP, ni `X-Frame-Options`, ni `Referrer-Policy`.                                                                                                                          | Élevée  |
| **Contraste insuffisant** sur 11 écrans (barre latérale) et 2 écrans (tableaux).                                                                                                                            | Moyenne |
| **Débordement horizontal** de `/vulnerabilites` à 1440 px, antérieur à cet audit.                                                                                                                           | Faible  |

## Limites connues

Les plus structurantes :

- **Limitation de débit et entrepôt d'imports en mémoire de processus** : non
  partagés entre instances.
- **Génération de PDF et inférence synchrones** : elles occupent le processus.
- **Pas de second facteur** d'authentification.
- **HTTPS obligatoire en production** : le cookie porte `Secure`, qu'un
  navigateur refuse en clair. Servir en `http://` donne une application où la
  connexion paraît réussir sans qu'aucune session ne persiste.
- **`eslint-plugin-jsx-a11y` installé mais non activé** : un garde du dépôt
  interdit de modifier `eslint.config.mjs`. L'audit `axe` couvre le besoin plus
  complètement, mais les règles de lint restent à câbler.

Liste complète : [docs/roadmap.md](docs/roadmap.md).

## Améliorations recommandées

Par valeur décroissante :

1. **Sortir l'état partagé du processus** — préalable à toute exécution
   multi-instances. Sans cela, la limitation de débit devient décorative dès la
   deuxième réplique.
2. **Mettre la génération lourde en file d'attente** — `ReportStatus.QUEUED`
   existe mais n'est jamais durable ; une file rendrait l'état honnête et
   lèverait le plafond de 75 fiches.
3. **Second facteur (TOTP)** — un facteur unique est le maillon faible le plus
   évident pour une plateforme qui centralise des faiblesses exploitables.
4. **Historisation réelle des indicateurs** — remplacerait la projection sur six
   mois par une véritable tendance.
5. **Créer les actifs depuis les hôtes du rapport** — supprimerait une étape
   manuelle et une source d'erreur.

## Où regarder en premier

| Question                                      | Fichier                                          |
| --------------------------------------------- | ------------------------------------------------ |
| Comment l'autorisation est-elle appliquée ?   | `src/server/auth/guards.ts`, `roles.ts`          |
| Comment un scan est-il rapproché d'un autre ? | `src/server/comparison/matcher.ts`               |
| Comment un PDF est-il composé ?               | `src/server/reports/snapshot.ts`, `document.tsx` |
| Comment la clé du modèle est-elle isolée ?    | `src/server/llm/registry.ts`                     |
| Que garantit l'anonymisation ?                | `src/server/anonymization/`                      |
| Pourquoi cette CSP ?                          | `src/lib/security-headers.ts`                    |
