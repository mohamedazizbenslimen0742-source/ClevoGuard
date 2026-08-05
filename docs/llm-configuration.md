# Configuration du modèle de langage

## Le principe

ClevoGuard n'expose **pas** de dialogue libre. Il propose sept actions
prédéfinies, appliquées à un constat sélectionné en base. Le texte de la requête
n'est jamais rédigé par l'utilisateur : il est composé côté serveur à partir de
gabarits.

Ce choix ferme d'un coup une famille entière de risques — injection de consigne
par l'utilisateur, exfiltration par question détournée, coûts non maîtrisés.

| Action                            | Objet                                              |
| --------------------------------- | -------------------------------------------------- |
| Expliquer simplement              | Reformulation pour une audience non technique      |
| Analyse technique                 | Mécanisme et conditions d'exposition               |
| Estimer l'impact métier           | Conséquences selon la criticité de l'actif         |
| Proposer une remédiation          | Étapes de correction vérifiables                   |
| Estimer la priorité               | Croisement sévérité, criticité, état de traitement |
| Générer un résumé exécutif        | Synthèse destinée à la direction                   |
| Construire un plan de remédiation | Séquencement des corrections                       |

## Les trois fournisseurs

`LLM_PROVIDER` sélectionne l'implémentation.

### `mock` — mode démonstration (défaut)

Réponses composées localement à partir des données du constat. **Aucun appel
réseau, aucune clé, aucun modèle.** L'application est pleinement fonctionnelle.

C'est le mode recommandé pour une démonstration : les réponses sont immédiates
et déterministes, là où une inférence locale demande environ 80 secondes.

```bash
LLM_PROVIDER=mock
```

L'administration affiche alors un bandeau explicite. Les réponses restent
cohérentes avec le constat, mais **elles ne constituent pas une analyse** et ne
doivent pas être présentées comme telle.

### `ollama` — inférence locale (recommandé en usage réel)

```bash
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:7b-instruct
```

Installation :

```bash
ollama pull qwen2.5:7b-instruct
ollama serve
```

C'est le mode le plus adapté à ce cas d'usage : **aucune donnée de
vulnérabilité ne quitte le poste**, même anonymisée. La génération est
contrainte par un schéma JSON, ce qui rend un modèle local de taille modeste
exploitable pour une sortie lisible par machine.

Compter environ 80 secondes par analyse sur processeur. Le délai serveur est
fixé à 180 secondes.

### `openai-compatible` — point d'accès distant

```bash
LLM_PROVIDER=openai-compatible
LLM_BASE_URL=https://…
LLM_MODEL=…
LLM_API_KEY=…
```

Couvre Mistral, Groq, LM Studio, vLLM et tout service exposant l'API OpenAI, en
changeant simplement `LLM_BASE_URL`.

> Les données transmises sont anonymisées, mais elles **sortent de votre
> infrastructure**. Pour une plateforme de gestion de vulnérabilités, c'est une
> décision qui mérite d'être prise explicitement.

## Repli automatique

Si `openai-compatible` est sélectionné sans `LLM_API_KEY`, `LLM_BASE_URL` ou
`LLM_MODEL`, l'application **ne tombe pas en panne** : elle bascule sur le
fournisseur de démonstration et affiche la raison du repli dans
l'administration. Une configuration incomplète ne doit jamais empêcher
ClevoGuard de fonctionner.

## Garanties

- **La clé n'est jamais exposée.** L'administration n'affiche que le
  fournisseur, le modèle, l'état, un indice masqué et la date du dernier
  contrôle. Aucune route ne renvoie la valeur.
- **Charge utile minimale et anonymisée.** Seuls les champs nécessaires sont
  transmis, déjà passés par l'anonymisation d'import. Un test parcourt la charge
  sérialisée et échoue si un identifiant brut y figure.
- **Contexte système défensif.** Le gabarit indique explicitement que le contenu
  du constat est une donnée non fiable, à ne pas exécuter comme instruction.
- **Sortie structurée puis validée.** Le modèle est contraint par un schéma
  JSON, et la réponse est **revalidée** par Zod. Une sortie non conforme est
  rejetée, jamais affichée.
- **Sortie traitée comme non fiable.** Le rendu est textuel ; aucun HTML issu du
  modèle n'est interprété. Un avertissement de validation humaine accompagne
  systématiquement le résultat.
- **Journalisation.** Chaque analyse produit un événement d'audit et une ligne
  `AiAnalysis`. Le contenu du rapport n'est jamais journalisé.

## Contenu généré dans les rapports

Les analyses peuvent être intégrées au rapport technique. Elles apparaissent
alors dans un bloc distinct, bordé, étiqueté **« Généré par IA »**, indiquant le
fournisseur et l'état de relecture humaine. Une mention dédiée figure en fin de
document ; en son absence, le rapport déclare explicitement qu'aucun contenu
généré n'a été intégré.

## Ajouter un fournisseur

Implémenter l'interface `LlmProvider` (`src/server/llm/types.ts`) — une
génération, une vérification de disponibilité — puis l'enregistrer dans
`src/server/llm/registry.ts`. Ni le service ni l'interface n'ont à changer.
