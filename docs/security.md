# Sécurité

Ce document décrit les contrôles réellement en place, et **ce qu'ils ne
couvrent pas**. Une protection annoncée mais absente serait pire qu'aucune
protection : elle ferait cesser de chercher.

## Modèle de menace

ClevoGuard héberge des données qui décrivent les faiblesses exploitables d'une
infrastructure. Les adversaires envisagés :

| Adversaire                                | Objectif                              |
| ----------------------------------------- | ------------------------------------- |
| Visiteur non authentifié                  | Accéder aux constats ou aux rapports  |
| Utilisateur authentifié de rôle inférieur | Dépasser ses droits                   |
| Attaquant réseau                          | Voler une session, injecter du script |
| Fournisseur de modèle                     | Recevoir des données identifiantes    |
| Auteur d'un rapport OpenVAS malveillant   | Exploiter l'analyseur XML             |

## Authentification

- **Mots de passe** : scrypt (`node:crypto`, N = 2^16, r = 8, p = 1), empreinte
  autodescriptive `scrypt$N$r$p$sel$empreinte`, comparaison en temps constant.
  Aucune dépendance native, donc aucun échec de compilation selon la plateforme.
- **Sessions** : jeton opaque de 32 octets. Seul son condensé SHA-256 est
  stocké — une copie de la base ne permet pas de rejouer une session.
- **Cookie** : `httpOnly`, `sameSite=lax`, `secure` en production, 8 heures,
  révocable immédiatement.
- **Énumération de comptes** : toute tentative infructueuse renvoie le même
  message. Le chemin « compte inconnu » consomme une vérification factice afin
  d'aligner les temps de réponse.

## Limitation de débit — deux fenêtres

Une seule fenêtre ne suffit pas, et il est utile de comprendre pourquoi.

| Fenêtre     | Clé                      | Plafond    | Ce qu'elle arrête                            |
| ----------- | ------------------------ | ---------- | -------------------------------------------- |
| Par couple  | origine + adresse e-mail | 10 / 5 min | L'acharnement sur **un** compte              |
| Par origine | origine seule            | 60 / 5 min | La **pulvérisation** sur de nombreux comptes |

La seconde a été ajoutée en Phase 8 après constat d'une faille réelle : la clé
combinant l'origine et l'adresse, un attaquant essayant un même mot de passe sur
de nombreux comptes ouvrait un compteur neuf à chaque adresse et n'était jamais
freiné. Un commentaire du code affirmait pourtant le contraire.

S'y ajoute un **verrouillage de compte persistant** : 15 minutes après 5 échecs.

## Autorisation

Matrice explicite, non hiérarchique (`src/server/auth/roles.ts`). Ajouter un
rôle oblige à déclarer chacune de ses permissions, ce qui évite les
élargissements de droits involontaires.

| Permission                                                           | ADMIN | ANALYST | VIEWER |
| -------------------------------------------------------------------- | :---: | :-----: | :----: |
| Lecture (actifs, scans, constats, comparaisons, rapports)            |   ✓   |    ✓    |   ✓    |
| `scan:import`, `remediation:write`, `report:generate`, `ai:generate` |   ✓   |    ✓    |   —    |
| `scan:delete`, `administration:*`                                    |   ✓   |    —    |   —    |

**Le rôle est relu en base à chaque requête.** Il n'est jamais lu depuis une
entrée navigateur. `src/proxy.ts` ne vérifie que la présence d'un cookie, pour
le confort de navigation : un cookie forgé le franchit et échoue au contrôle
serveur qui suit.

L'interface masque les commandes inutilisables, mais **le masquage n'est pas un
contrôle**. Les tests de rôle formulent les requêtes directement, sans passer
par l'interface, et vérifient que le serveur répond 403.

## En-têtes et politique de contenu

| En-tête                                           | Valeur                                                                                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Content-Security-Policy`                         | nonce par requête, `strict-dynamic`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `connect-src 'self'` |
| `X-Frame-Options`                                 | `DENY`                                                                                                                                            |
| `X-Content-Type-Options`                          | `nosniff`                                                                                                                                         |
| `Referrer-Policy`                                 | `strict-origin-when-cross-origin`                                                                                                                 |
| `Permissions-Policy`                              | caméra, micro, géolocalisation, USB… refusés                                                                                                      |
| `Cross-Origin-Opener-Policy` / `-Resource-Policy` | `same-origin`                                                                                                                                     |
| `Strict-Transport-Security`                       | production seulement                                                                                                                              |
| `X-Robots-Tag`                                    | `noindex, nofollow`                                                                                                                               |

La CSP repose sur un **nonce régénéré à chaque requête**. Une politique
reposant sur `'unsafe-inline'` pour les scripts n'offrirait aucune protection
contre l'injection — c'est précisément le vecteur qu'elle prétend fermer. En
production, la vérification montre **zéro script sans nonce**.

`'unsafe-inline'` demeure sur les **styles** : Radix positionne ses surfaces
flottantes par attribut `style`. Un style injecté ne permet pas d'exécuter du
code ; le risque résiduel est le maquillage d'interface.

## CSRF

Deux protections indépendantes :

- **`sameSite=lax`** : le navigateur n'attache pas le cookie de session à une
  requête intersite, ce qui ferme la CSRF classique par formulaire.
- **Server Actions** : Next.js vérifie la concordance `Origin` / `Host`.

## Isolation des secrets

- La clé du fournisseur n'est lue que côté serveur. L'administration n'affiche
  que le fournisseur, le modèle, l'état, un **indice masqué** et la date du
  dernier contrôle.
- `bun run audit:bundle` recherche dans `.next/static` les **valeurs réelles**
  des secrets, pas des noms de variables.
- Un test parcourt toutes les réponses réseau d'une navigation complète et
  échoue si un secret y figure.

## Anonymisation

`AnonymizationMapping` stocke un HMAC de recherche et un chiffré AES-256-GCM —
**jamais la valeur d'origine en clair**. L'anonymisation est appliquée à
l'import, avant tout enregistrement.

La charge transmise au modèle ne contient que des alias. Un test parcourt la
charge sérialisée et échoue si un identifiant brut y figure.

## Analyse XML

| Protection                 | Mécanisme                                                         |
| -------------------------- | ----------------------------------------------------------------- |
| XXE et expansion d'entités | Toute déclaration `DOCTYPE` est refusée, sans exception           |
| Épuisement mémoire         | Lecture en flux, plafond d'octets appliqué **pendant** la lecture |
| Imbrication excessive      | Compteur de profondeur, 100 niveaux                               |
| Volume abusif              | Plafonds sur éléments, résultats et longueur des champs           |

L'analyseur `saxes` n'effectue **aucune entrée/sortie** : la résolution
d'entités externes est structurellement impossible.

## Journalisation

Les adresses IP et agents utilisateurs ne sont conservés que sous forme de HMAC
tronqué. Aucun contenu de rapport importé n'est journalisé. Les quatre
`console.error` du code émettent un libellé fixe, jamais une charge utile.

## Téléchargement de rapport

- Autorisation revérifiée : connaître un identifiant ne donne aucun droit.
- Portée d'organisation appliquée **dans la requête** : un rapport étranger est
  indiscernable d'un rapport inexistant (404 dans les deux cas).
- Noms de fichiers construits par **liste blanche** (`[a-z0-9-]` uniquement) :
  traversée de chemin et injection d'en-tête écartées par construction.
- `Cache-Control: private, no-store`.

## Ce qui n'est pas couvert

Honnêtement, et sans atténuation :

- **Pas de second facteur.** Un mot de passe volé donne un accès complet.
- **Limitation de débit en mémoire de processus** : elle n'est pas partagée
  entre instances. Derrière plusieurs répliques, les plafonds se multiplient.
- **Pas de rotation de secrets** ni de gestion de coffre.
- **Pas de chiffrement au repos** au niveau de la base : seules les
  correspondances d'anonymisation sont chiffrées applicativement.
- **`x-forwarded-for` est cru sur parole.** Derrière un proxy non maîtrisé, un
  attaquant peut falsifier l'origine et contourner la limitation de débit.
- **Pas d'audit de sécurité externe.** Les contrôles décrits ici ont été
  vérifiés par les tests du dépôt, non par un tiers.
