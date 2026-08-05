import { expect, test as setup } from "@playwright/test";

export const ADMIN_STATE = "e2e/.auth/admin.json";

/**
 * Ouvre une session administrateur une seule fois et enregistre le cookie pour
 * les autres projets Playwright. Les identifiants proviennent des variables
 * d'environnement de développement alimentées par le seed : aucun mot de passe
 * n'est écrit dans le dépôt.
 */
setup("authentifie un administrateur", async ({ page }) => {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error(
      "SEED_ADMIN_EMAIL et SEED_ADMIN_PASSWORD sont requis. Copier .env.example vers .env puis lancer `bun run db:seed`.",
    );
  }

  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Vue d’ensemble" }),
  ).toBeVisible({ timeout: 30_000 });

  await page.context().storageState({ path: ADMIN_STATE });
});
