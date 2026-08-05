# Tests

## Deux niveaux, et pourquoi pas trois

ClevoGuard a des tests **unitaires** (Vitest) et des tests **bout en bout**
(Playwright). Il n'y a pas de niveau « intégration » distinct, et c'est
délibéré.

Les tests bout en bout _sont_ les tests d'intégration de ce projet : ils
traversent HTTP, les Server Actions, les services, Prisma et une véritable base
PostgreSQL. Fabriquer un troisième niveau, qui simulerait la base pour tester
les services, vérifierait surtout la fidélité des simulacres — pas le
comportement réel.

| Niveau       | Outil      | Ce qu'il couvre                                                                   |
| ------------ | ---------- | --------------------------------------------------------------------------------- |
| Unitaire     | Vitest     | Modules purs : rapprochement, rapports, en-têtes, empreintes, limitation de débit |
| Bout en bout | Playwright | Parcours réels sur l'application et la base, deux résolutions                     |

## Commandes

```bash
bun run test              # unitaires
bun run test:watch        # unitaires, en continu
bun run test:coverage     # unitaires + couverture
bun run test:e2e          # réamorce la base puis lance Playwright
bun run test:e2e:only     # Playwright seul, sans réamorçage
```

La batterie complète :

```bash
bun run format:check
bun run lint
bun run typecheck
bun run test:coverage
bun run build
bun run audit:bundle      # exige un build préalable
bun run audit:deps
bun run test:e2e
```

## Les scénarios bout en bout

| Fichier                     | Objet                                                          |
| --------------------------- | -------------------------------------------------------------- |
| `auth.spec.ts`              | Connexion, déconnexion, refus, énumération de comptes          |
| `journey.spec.ts`           | **Parcours complet en 13 étapes**, connexion → déconnexion     |
| `principal-journey.spec.ts` | Import réel, comparaison, rapport, régénération                |
| `navigation.spec.ts`        | Accessibilité de chaque destination                            |
| `roles.spec.ts`             | Séparation ADMIN / ANALYST / VIEWER                            |
| `security.spec.ts`          | En-têtes, CSP, cookies, traversée, secrets, limitation         |
| `accessibility.spec.ts`     | WCAG 2.1 A/AA sur 11 écrans, clavier, focus                    |
| `ux.spec.ts`                | Débordement à 320/768/1440/1920, liens morts, boutons sans nom |

## Principes suivis

**Tester le comportement du serveur, pas l'affichage.** Masquer un bouton n'est
pas un contrôle d'accès : les tests de rôle formulent les requêtes directement
et vérifient le code de statut.

**Prouver les propriétés négatives.** Plusieurs tests échouent si quelque chose
_apparaît_ : un secret dans le paquet, un `cuid` dans un PDF, une adresse IP
dans la charge transmise au modèle.

**Démontrer sans base quand c'est possible.** Les modules de rapprochement et de
rapport sont purs ; leur comportement se vérifie sans PostgreSQL et sans
produire un seul octet de PDF.

**Documenter les limites dans les tests.** Un cas de `rate-limit.test.ts`
constate explicitement ce que la fenêtre par couple _ne peut pas_ arrêter. Sans
lui, quelqu'un reconstruirait la fausse hypothèse qui a produit la faille.

## Écrire un test

Unitaire — à côté du module, en `*.test.ts` :

```ts
import { describe, expect, it } from "vitest";

describe("mon module", () => {
  it("décrit un comportement, pas une implémentation", () => {
    expect(true).toBe(true);
  });
});
```

Un test de rendu PDF doit imposer l'environnement Node, car `renderToBuffer`
s'appuie sur des API absentes de l'environnement jsdom par défaut :

```ts
// @vitest-environment node
```

Bout en bout — dans `e2e/`, en `*.spec.ts`. La session administrateur est
partagée via `auth.setup.ts`. Pour partir d'un navigateur vierge :

```ts
test.use({ storageState: { cookies: [], origins: [] } });
```

## Couverture

La configuration utilise une **liste explicite** de fichiers
(`vitest.config.mts`), et non un motif global. Un module n'entre dans la mesure
que lorsqu'il est réellement couvert : une couverture diluée par des fichiers
non testés donnerait un chiffre flatteur et faux.

## Pièges rencontrés

- **`getByRole("alert")` correspond à deux éléments.** Next.js pose son propre
  `role="alert"` vide pour annoncer les navigations. Filtrer sur un texte non
  vide.
- **Ne pas enchaîner sans attendre.** Relancer une navigation pendant qu'une
  Server Action est en vol l'interrompt : la requête n'atteint jamais le
  serveur.
- **`waitForLoadState("networkidle")` est lent et fragile.** `page.goto` attend
  déjà le chargement.
- **Ne pas lancer la suite contre un serveur de production local.** Le cookie de
  session y porte `Secure`, que le navigateur refuse sur `http://` : toutes les
  requêtes authentifiées répondent alors 401.
