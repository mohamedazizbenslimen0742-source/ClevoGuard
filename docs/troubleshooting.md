# Dépannage

## Démarrage

### « SESSION_SECRET doit contenir au moins 32 caractères »

La validation d'environnement arrête l'application plutôt que de la laisser
démarrer à moitié configurée.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Renseigner la valeur dans `.env.local` **et** `.env`.

### La base est injoignable

```bash
docker compose ps
bun run db:up
```

Le port hôte est **5433**, pas 5432 — décalage délibéré pour éviter le conflit
avec une installation PostgreSQL native. Vérifier que `DATABASE_URL` pointe bien
sur `5433`.

### Le port 3000 est occupé

```bash
# Windows
powershell -Command "Get-NetTCPConnection -LocalPort 3000 -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"
```

## Authentification

### La connexion réussit puis retombe sur l'écran de connexion

Symptôme classique d'un serveur de **production servi en HTTP**. Le cookie porte
`Secure` en production, et le navigateur refuse de le conserver sur `http://`.

Utiliser `bun run dev` en local, ou placer un terminateur TLS devant
l'application. Voir `deployment.md`.

### « Trop de tentatives de connexion »

La limitation de débit s'est déclenchée : 10 essais par 5 minutes pour un couple
(origine, compte), 60 par origine. Elle est conservée **en mémoire de
processus** : redémarrer le serveur remet les compteurs à zéro.

### Un compte est verrouillé

Verrouillage persistant de 15 minutes après 5 échecs. Pour le lever
immédiatement en développement :

```bash
bun run db:seed
```

### Les identifiants de démonstration ne fonctionnent pas

Les mots de passe proviennent des variables `SEED_*_PASSWORD`. Si elles étaient
absentes lors du dernier seed, une valeur aléatoire a été générée et affichée
**une seule fois**. Renseigner les variables puis réamorcer.

## Import OpenVAS

### « Le rapport n'a pas pu être analysé »

Causes fréquentes, par ordre de probabilité :

1. **Le fichier contient une déclaration `DOCTYPE`** — refusée sans exception,
   c'est la protection contre XXE.
2. Le fichier n'est pas un rapport GMP (structure `report`/`results` absente).
3. Le fichier dépasse `OPENVAS_MAX_UPLOAD_BYTES` (50 Mo par défaut).
4. Imbrication supérieure à 100 niveaux.

### Le brouillon d'import a disparu

L'entrepôt des imports en attente réside en mémoire de processus et expire au
bout de 15 minutes. Un redémarrage du serveur l'invalide également. Recharger le
fichier.

## Analyse assistée par IA

### L'analyse expire

Avec Ollama sur processeur, compter environ 80 secondes. Le délai serveur est de
180 secondes.

```bash
curl http://127.0.0.1:11434/api/tags     # Ollama répond-il ?
ollama pull qwen2.5:7b-instruct
```

Pour une démonstration, préférer `LLM_PROVIDER=mock` : réponses immédiates et
déterministes.

### L'administration indique un repli sur le mode démonstration

`openai-compatible` est sélectionné mais `LLM_API_KEY`, `LLM_BASE_URL` ou
`LLM_MODEL` manque. La raison exacte est affichée dans l'administration. C'est
un comportement voulu : une configuration incomplète ne doit jamais empêcher
l'application de fonctionner.

## Rapports

### « La composition du rapport a échoué »

Réduire le périmètre. Un rapport technique détaille au plus 75 constats ; le
sommaire reste exhaustif et une mention signale la troncature.

### Le téléchargement répond 404

Trois causes possibles, indistinguables **à dessein** : le rapport n'existe pas,
il appartient à une autre organisation, ou son état n'est pas `READY`. Ne pas
distinguer ces cas empêche d'énumérer les rapports d'autrui.

## Tests

### Les tests bout en bout échouent en 401

La suite est probablement lancée contre un serveur de **production** local.
L'arrêter et laisser Playwright démarrer le serveur de développement.

### Un test signale « strict mode violation » sur `getByRole("alert")`

Next.js pose son propre `role="alert"` vide pour annoncer les navigations.
Filtrer sur un texte non vide :

```ts
page.getByRole("alert").filter({ hasText: /\S/ }).first();
```

### Les tests d'accessibilité échouent sur le contraste

`axe` mesure le contraste **calculé**. La règle du projet : `slate-400` sur fond
sombre, `slate-500` ou plus foncé sur fond clair. Le message d'erreur nomme le
sélecteur fautif.

### La première exécution est lente

Le serveur de développement compile chaque route à la demande. Les scénarios qui
parcourent les onze écrans prévoient un délai élargi pour cette raison.

## Vérification

```bash
bun run format:check && bun run lint && bun run typecheck
bun run test:coverage
bun run build && bun run audit:bundle
bun run test:e2e
```
