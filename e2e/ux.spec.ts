import { expect, test } from "@playwright/test";

import { isApplicationError } from "./support/console-filter";

/**
 * Revue d'expérience automatisée.
 *
 * Ces contrôles remplacent une inspection visuelle par des invariants
 * mesurables : un débordement horizontal, un bouton sans nom ou un lien mort se
 * constatent, ils ne se jugent pas. Ce qui relève réellement du goût — le
 * rythme visuel, la hiérarchie — n'est pas testé ici, et c'est volontaire.
 */

const routes = [
  "/",
  "/actifs",
  "/scans",
  "/vulnerabilites",
  "/remediation",
  "/comparaisons",
  "/rapports",
  "/assistant-ia",
  "/administration",
  "/documentation",
  "/parametres",
] as const;

const viewports = [
  { height: 640, label: "mobile étroit", width: 320 },
  { height: 900, label: "tablette", width: 768 },
  { height: 900, label: "ordinateur portable", width: 1440 },
  { height: 1080, label: "grand écran", width: 1920 },
] as const;

test.describe("comportement responsive", () => {
  for (const viewport of viewports) {
    test(`aucune page ne déborde en ${viewport.label} (${viewport.width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize({
        height: viewport.height,
        width: viewport.width,
      });

      // Le serveur de développement compile chaque route à la demande : la
      // première visite est lente sans que la mise en page soit en cause.
      test.setTimeout(180_000);

      const overflowing: string[] = [];

      for (const route of routes) {
        await page.goto(route);

        /*
         * Un défilement horizontal du document entier trahit un contenu qui ne
         * tient pas. Les conteneurs prévus pour défiler — tableaux larges,
         * diagrammes — sont légitimes : seul le corps de page est mesuré.
         */
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );

        // Deux pixels de tolérance : les arrondis de sous-pixel ne sont pas
        // des défauts de mise en page.
        if (overflow > 2) overflowing.push(`${route} (+${overflow}px)`);
      }

      expect(overflowing).toEqual([]);
    });
  }
});

test.describe("intégrité de l’interface", () => {
  test("aucune page ne produit d’erreur de console", async ({ page }) => {
    test.setTimeout(180_000);

    const errors: string[] = [];

    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") {
        errors.push(`${page.url()} — ${message.text()}`);
      }
    });
    page.on("pageerror", (error) =>
      errors.push(`${page.url()} — ${error.message}`),
    );

    for (const route of routes) {
      await page.goto(route);
    }

    expect(errors.filter(isApplicationError)).toEqual([]);
  });

  test("chaque commande visible porte un nom accessible", async ({ page }) => {
    // Un bouton sans nom est inutilisable au lecteur d'écran et illisible dans
    // un rapport de test : c'est un défaut, pas un détail.
    test.setTimeout(180_000);

    const anonymous: string[] = [];

    for (const route of routes) {
      await page.goto(route);

      const buttons = await page.getByRole("button").all();

      for (const button of buttons) {
        if (!(await button.isVisible())) continue;

        const name = (
          (await button.getAttribute("aria-label")) ??
          (await button.textContent()) ??
          ""
        ).trim();

        if (name === "") anonymous.push(route);
      }
    }

    expect(anonymous).toEqual([]);
  });

  test("aucun lien interne ne pointe vers une page inexistante", async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);

    const broken: string[] = [];
    const seen = new Set<string>();

    for (const route of routes) {
      await page.goto(route);

      const targets = await page
        .getByRole("link")
        .evaluateAll((links) =>
          links
            .map((link) => link.getAttribute("href"))
            .filter(
              (href): href is string =>
                href !== null && href.startsWith("/") && !href.startsWith("//"),
            ),
        );

      for (const target of targets) {
        if (seen.has(target)) continue;
        seen.add(target);

        const response = await request.get(target, { timeout: 60_000 });

        // 404 et 500 sont des liens morts ; une redirection reste valide.
        if (response.status() >= 400) {
          broken.push(`${route} → ${target} (${response.status()})`);
        }
      }
    }

    expect(broken).toEqual([]);
  });
});

test.describe("états vides", () => {
  test("annonce l’absence de résultat plutôt que d’afficher un vide", async ({
    page,
  }) => {
    await page.goto("/actifs");
    await page
      .getByPlaceholder("Rechercher un actif")
      .fill("actif-qui-nexiste-pas-zzz");

    // Une liste vide sans explication laisse l'utilisateur croire à une panne.
    await expect(page.getByText(/aucun|aucune/i).first()).toBeVisible();
  });

  test("annonce l’absence de vulnérabilité correspondante", async ({
    page,
  }) => {
    await page.goto("/vulnerabilites");
    await page
      .getByPlaceholder("Rechercher une vulnérabilité ou un CVE")
      .fill("CVE-0000-00000");

    await expect(page.getByText(/aucun|aucune/i).first()).toBeVisible();
  });
});
