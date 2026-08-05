import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Audit d'accessibilité sur les pages réellement rendues.
 *
 * L'analyse statique du code ne voit ni le contraste calculé, ni l'ordre de
 * tabulation, ni les rôles produits par les composants tiers. Cet audit porte
 * donc sur le résultat, et non sur la source.
 *
 * Le référentiel retenu est WCAG 2.1 niveaux A et AA, qui correspond à
 * l'exigence usuelle d'un outil professionnel.
 */

const routes = [
  ["/", "Vue d’ensemble"],
  ["/actifs", "Actifs"],
  ["/scans", "Scans"],
  ["/vulnerabilites", "Vulnérabilités"],
  ["/remediation", "Remédiation"],
  ["/comparaisons", "Comparaisons"],
  ["/rapports", "Rapports"],
  ["/assistant-ia", "Assistant IA"],
  ["/administration", "Administration"],
  ["/documentation", "Documentation"],
  ["/parametres", "Paramètres"],
] as const;

async function analyse(page: Page) {
  return new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
}

/** Résumé lisible : la liste brute d'axe est illisible dans un rapport. */
function describeViolations(
  violations: Awaited<ReturnType<typeof analyse>>["violations"],
): string {
  return violations
    .map(
      (violation) =>
        `${violation.id} (${violation.impact ?? "inconnu"}) — ${violation.help}\n` +
        violation.nodes
          .slice(0, 3)
          .map((node) => `    ${node.target.join(" ")}`)
          .join("\n"),
    )
    .join("\n");
}

test.describe("accessibilité des écrans", () => {
  for (const [path, label] of routes) {
    test(`${label} ne présente aucune violation WCAG A/AA`, async ({
      page,
    }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");

      const { violations } = await analyse(page);

      expect(describeViolations(violations)).toBe("");
    });
  }
});

test.describe("navigation au clavier", () => {
  test("permet d’atteindre le contenu sans souris", async ({ page }) => {
    await page.goto("/");

    // Une poignée de tabulations doit suffire à entrer dans l'application :
    // un piège de focus ou un ordre incohérent se manifesterait ici.
    const reached: string[] = [];

    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press("Tab");

      const focused = await page.evaluate(() => {
        const element = document.activeElement;

        if (element === null || element === document.body) return null;

        return `${element.tagName.toLowerCase()}:${element.textContent?.trim().slice(0, 30) ?? ""}`;
      });

      if (focused !== null) reached.push(focused);
    }

    expect(reached.length).toBeGreaterThan(0);
  });

  test("laisse un indicateur de focus visible", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");

    // Un focus invisible rend la navigation clavier inutilisable en pratique,
    // même lorsque l'ordre de tabulation est correct.
    const outline = await page.evaluate(() => {
      const element = document.activeElement;

      if (element === null) return null;

      const style = window.getComputedStyle(element);

      return {
        boxShadow: style.boxShadow,
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    });

    expect(outline).not.toBeNull();

    const hasVisibleFocus =
      (outline?.outlineStyle !== "none" && outline?.outlineWidth !== "0px") ||
      (outline?.boxShadow !== "none" && outline?.boxShadow !== "");

    expect(hasVisibleFocus).toBe(true);
  });

  test("ferme un dialogue à la touche Échap", async ({ page }) => {
    await page.goto("/actifs");
    await page.getByPlaceholder("Rechercher un actif").fill("VPS-173");
    await page.getByRole("button", { name: "Voir VPS-173" }).click();

    const dialog = page.getByRole("dialog", { name: "Détail de VPS-173" });
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
});

test.describe("langue du document", () => {
  test("déclare le français", async ({ page }) => {
    // Sans cette déclaration, un lecteur d'écran prononcerait l'interface avec
    // une phonétique anglaise.
    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });
});
