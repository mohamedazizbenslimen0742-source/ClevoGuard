# Limites connues et suites

## Limites connues

### Structurelles

| Limite                                          | Conséquence                                                                              |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Limitation de débit **en mémoire de processus** | Non partagée entre instances : derrière plusieurs répliques, les plafonds se multiplient |
| Entrepôt des imports en attente en mémoire      | Un redémarrage invalide un brouillon ; expiration à 15 minutes                           |
| Génération de PDF et inférence **synchrones**   | Elles occupent le processus. `ReportStatus` porte `QUEUED`, mais aucune file n'existe    |
| Une seule organisation exploitée                | Le modèle porte `Organization`, la multi-tenance n'est pas réellement mise en œuvre      |
| `x-forwarded-for` cru sur parole                | Derrière un proxy non maîtrisé, l'origine est falsifiable                                |

### Fonctionnelles

- **Import XML uniquement** ; le CSV n'est pas pris en charge.
- **Les constats sont rattachés à l'actif sélectionné** : pas de création
  automatique d'actifs à partir des hôtes du rapport.
- **La comparaison porte sur une paire de scans d'un même actif.** Pas de vue
  consolidée multi-actifs, ni de série chronologique.
- **Le rapport technique détaille au plus 75 constats.** Le sommaire reste
  exhaustif et la troncature est signalée.
- **La page de garde d'un rapport n'est pas numérotée** — usage courant, mais
  c'est un choix.
- **Le score de risque** est une moyenne de poids de sévérité : il ne pondère ni
  par la criticité de l'actif, ni par l'exploitabilité réelle.
- **La courbe d'évolution sur six mois est une projection.** Aucune table
  d'historisation n'est alimentée ; seul le dernier point est réel.
- **L'assistant IA analyse un constat à la fois** : il ne raisonne ni sur un
  ensemble, ni sur l'historique d'un actif.
- **`GeneratedReport` n'est pas amorcé** par le seed : l'historique démarre vide.

### Sécurité

- **Pas de second facteur.** Un mot de passe volé donne un accès complet.
- **Pas de rotation de secrets**, pas d'intégration à un coffre.
- **Pas de chiffrement au repos** au niveau de la base ; seules les
  correspondances d'anonymisation sont chiffrées applicativement.
- **Aucune politique de purge appliquée** : `AuditEvent` et `GeneratedReport`
  croissent sans limite.
- **Pas d'audit externe.** Les contrôles ont été vérifiés par les tests du
  dépôt, non par un tiers.

### Outillage

- **`eslint-plugin-jsx-a11y` est installé mais non activé.** Un garde du dépôt
  interdit la modification de `eslint.config.mjs` ; il ne distingue pas un
  renforcement d'un affaiblissement. L'audit `axe` sur les pages rendues couvre
  le besoin de façon plus complète, mais les règles de lint restent à câbler si
  le garde est levé.

## Suites recommandées

Par ordre de valeur décroissante.

### 1. Sortir l'état partagé du processus

Porter la limitation de débit et l'entrepôt des imports vers un magasin partagé.
C'est le préalable à toute exécution multi-instances : sans cela, la limitation
de débit devient décorative dès la deuxième réplique.

### 2. Mettre la génération lourde en file d'attente

`ReportStatus.QUEUED` existe déjà mais n'est jamais durable. Une file rendrait
l'état honnête, lèverait le plafond de 75 fiches et éviterait qu'une inférence
de 80 secondes n'occupe le processus.

### 3. Second facteur d'authentification

TOTP suffirait. Pour une plateforme qui centralise les faiblesses exploitables
d'une infrastructure, un facteur unique est le maillon faible le plus évident.

### 4. Historisation réelle des indicateurs

Une table d'instantanés quotidiens remplacerait la projection sur six mois par
une véritable tendance, et permettrait des comparaisons chronologiques.

### 5. Créer les actifs à partir des hôtes du rapport

Aujourd'hui l'opérateur choisit l'actif ; le rapport contient pourtant les
hôtes. Les rapprocher automatiquement, avec confirmation, supprimerait une étape
manuelle et une source d'erreur.

### 6. Politique de purge appliquée

L'interface d'administration propose déjà des durées de rétention, mais rien ne
les applique. Une tâche de purge les rendrait effectives.

### 7. Comparaison multi-actifs

Étendre la comparaison à un périmètre entier, et non à une seule paire de scans,
donnerait une lecture de campagne plutôt que de machine.

### 8. Télémétrie

Traces et métriques : sans elles, un incident en production s'analyse à
l'aveugle.
