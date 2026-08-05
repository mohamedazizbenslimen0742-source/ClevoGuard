import { expect, test } from "@playwright/test";

import { isApplicationError } from "./support/console-filter";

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

test.describe("application navigation", () => {
  for (const [path, heading] of routes) {
    test(`${heading} is reachable`, async ({ page }) => {
      const browserErrors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning") {
          browserErrors.push(message.text());
        }
      });
      page.on("pageerror", (error) => browserErrors.push(error.message));

      await page.goto(path);

      await expect(page).toHaveURL(
        new RegExp(`${path === "/" ? "/?$" : `${path}/?$`}`),
      );
      await expect(
        page.getByRole("heading", { level: 1, name: heading }),
      ).toBeVisible();
      expect(browserErrors.filter(isApplicationError)).toEqual([]);
    });
  }

  test("desktop sidebar can be collapsed and expanded", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name.includes("mobile"),
      "Scénario bureau uniquement",
    );
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Réduire la navigation" });

    await toggle.click();
    await expect(
      page.getByRole("button", { name: "Développer la navigation" }),
    ).toBeVisible();
  });

  test("mobile navigation opens and reaches a destination", async ({
    page,
  }, testInfo) => {
    test.skip(
      !testInfo.project.name.includes("mobile"),
      "Scénario mobile uniquement",
    );
    await page.goto("/");

    await page.getByRole("button", { name: "Ouvrir la navigation" }).click();
    await page.getByRole("link", { name: "Scans" }).click();

    await expect(page).toHaveURL(/\/scans\/?$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Scans" }),
    ).toBeVisible();
  });
});
