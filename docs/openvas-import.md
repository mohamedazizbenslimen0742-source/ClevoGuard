# Import d'un rapport OpenVAS

## L'assistant en cinq étapes

`/scans/importer`

1. **Fichier** — extension et type MIME contrôlés. Un rapport de démonstration
   fictif est disponible en un clic.
2. **Contexte** — nom, actif ciblé, type de scan, date, notes. Revalidés côté
   serveur par Zod.
3. **Confidentialité** — le fichier est **réellement analysé** par
   `POST /api/scans/import/analyse`, qui renvoie un aperçu des correspondances
   d'anonymisation, la répartition par sévérité et les avertissements.
   **Aucune écriture n'a lieu à ce stade.**
4. **Enregistrement** — `POST /api/scans/import/commit` insère le scan, les
   constats et leurs occurrences dans une transaction unique.
5. **Résultats** — compteurs réels et lien vers le scan créé.

La séparation des étapes 3 et 4 est délibérée : l'utilisateur voit exactement ce
qui sera anonymisé **avant** que quoi que ce soit ne soit écrit.

## Obtenir un export depuis Greenbone

Dans l'interface GSA : **Scans → Reports**, ouvrir un rapport, puis
**Download Report** au format **XML**.

En ligne de commande :

```bash
gvm-cli --gmp-username admin --gmp-password '…' \
  socket --xml '<get_reports report_id="…" format_id="…"/>' > rapport.xml
```

## Sécurité de l'analyse

L'analyse s'appuie sur `saxes`, un analyseur SAX en flux qui n'effectue
**aucune entrée/sortie** : la résolution d'entités externes est structurellement
impossible.

| Protection                 | Mécanisme                                                                 |
| -------------------------- | ------------------------------------------------------------------------- |
| XXE et expansion d'entités | Toute déclaration `DOCTYPE` est refusée, sans exception                   |
| Épuisement mémoire         | Lecture en flux, plafond d'octets appliqué **pendant** la lecture         |
| Imbrication excessive      | Compteur de profondeur, 100 niveaux maximum                               |
| Volume abusif              | Plafonds sur le nombre d'éléments, de résultats et la longueur des champs |
| Rapport étranger           | Refus si aucune structure `report`/`results` n'est reconnue               |

Le plafond de téléversement se règle via `OPENVAS_MAX_UPLOAD_BYTES` (50 Mo par
défaut). Le fichier téléversé n'est **jamais** écrit sur disque, jamais
journalisé, et n'est pas conservé entre les étapes 3 et 4 : seuls les constats
déjà normalisés et anonymisés transitent, en mémoire, pendant 15 minutes au
plus.

Les avertissements d'analyse proviennent d'un catalogue fermé et n'interpolent
que des compteurs : un message ne peut pas divulguer une adresse ou un extrait
du rapport.

## Anonymisation

Toute valeur sensible est remplacée avant enregistrement, de façon déterministe
et à portée d'organisation :

| Type           | Alias          |
| -------------- | -------------- |
| Adresse IP     | `HOST-001`     |
| Nom d'hôte     | `HOSTNAME-001` |
| Nom de domaine | `DOMAIN-001`   |
| Actif          | `ASSET-001`    |
| Adresse e-mail | `USER-001`     |

Les champs structurés sont anonymisés avec un type explicite ; les textes libres
(description, preuve, impact, solution) passent par une détection qui remplace
adresses, domaines et adresses e-mail au fil du texte.

La table `AnonymizationMapping` ne conserve **jamais** la valeur d'origine en
clair : un HMAC sert de clé de recherche, un chiffré AES-256-GCM de sauvegarde.

## Déduplication

Un constat est identifié par une empreinte construite sur des champs stables :

```text
alias_actif | OID_NVT | port | protocole
```

Le titre est délibérément exclu : il varie d'une version de flux OpenVAS à
l'autre. C'est cette empreinte qui permet de rapprocher un scan initial et un
scan de validation, et donc de distinguer les constats corrigés, persistants et
nouveaux.

`Finding` porte la vulnérabilité logique dédupliquée ; `FindingOccurrence`
enregistre chaque observation dans un scan donné.

## Utiliser un vrai export

Un export XML issu de votre propre instance OpenVAS peut être importé tel quel :
c'est la meilleure façon de valider le lecteur face aux variations de format
entre versions de GVM.

En revanche, **un rapport réel ne doit jamais être versionné** : il décrit les
faiblesses exploitables de votre infrastructure. Les fichiers `*.report.xml`
sont ignorés par Git, et l'application n'écrit jamais le fichier téléversé sur
disque. Le rapport présent dans le dépôt (`src/server/openvas/__fixtures__/`)
est entièrement fictif.

## Limites connues

- **XML uniquement.** L'import CSV n'est pas pris en charge.
- **L'entrepôt des imports en attente réside en mémoire de processus** : un
  redémarrage invalide un brouillon et invite à recharger le fichier.
- **Les constats sont rattachés à l'actif sélectionné.** La création automatique
  d'actifs à partir des hôtes du rapport reste à faire.
- **Identifiant NVT absent** : repli documenté sur les autres composantes de
  l'empreinte. Le rapprochement reste possible mais moins discriminant, et
  l'interface le signale.
