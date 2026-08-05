import { expect, test, type Page } from "@playwright/test";

/**
 * Séparation des rôles vérifiée à l'exécution.
 *
 * La matrice de `src/server/auth/roles.ts` est la référence, mais une matrice
 * correcte mal appliquée resterait invisible. Ces scénarios contrôlent donc le
 * comportement réel du serveur : masquer une commande dans l'interface ne vaut
 * pas contrôle d'accès, et c'est précisément ce que ces tests distinguent.
 */

test.use({ storageState: { cookies: [], origins: [] } });

const viewerEmail = process.env.SEED_VIEWER_EMAIL ?? "";
const viewerPassword = process.env.SEED_VIEWER_PASSWORD ?? "";
const analystEmail = process.env.SEED_ANALYST_EMAIL ?? "";
const analystPassword = process.env.SEED_ANALYST_PASSWORD ?? "";

async function signIn(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/connexion"), {
    timeout: 30_000,
  });
}

test.describe("profil lecteur", () => {
  test.skip(
    viewerEmail === "" || viewerPassword === "",
    "Identifiants de démonstration lecteur absents",
  );

  test("consulte les écrans de lecture", async ({ page }) => {
    await signIn(page, viewerEmail, viewerPassword);

    for (const [path, heading] of [
      ["/", "Vue d’ensemble"],
      ["/actifs", "Actifs"],
      ["/vulnerabilites", "Vulnérabilités"],
      ["/comparaisons", "Comparaisons"],
      ["/rapports", "Rapports"],
    ] as const) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { level: 1, name: heading }),
      ).toBeVisible();
    }
  });

  test("ne peut pas produire de rapport", async ({ page }) => {
    await signIn(page, viewerEmail, viewerPassword);
    await page.goto("/rapports");

    // La commande est désactivée, et l'interface explique pourquoi plutôt que
    // de laisser l'utilisateur deviner.
    await expect(
      page.getByRole("button", { name: "Générer le PDF" }),
    ).toBeDisabled();
    await expect(
      page.getByText("pas d’en produire de nouveaux", { exact: false }),
    ).toBeVisible();
  });

  test("ne peut pas déclencher une analyse assistée par IA", async ({
    page,
  }) => {
    await signIn(page, viewerEmail, viewerPassword);

    // Le contrôle est exercé côté serveur : la requête est formée directement,
    // sans passer par l'interface qui masque le bouton.
    const response = await page.request.post("/api/ai/analyse", {
      data: { action: "SIMPLE_EXPLANATION", findingId: "finding-regresshion" },
    });

    expect(response.status()).toBe(403);
  });

  test("n’atteint pas l’administration", async ({ page }) => {
    await signIn(page, viewerEmail, viewerPassword);
    await page.goto("/administration");

    await expect(page.getByText("Accès restreint")).toBeVisible();
  });
});

test.describe("profil analyste", () => {
  test.skip(
    analystEmail === "" || analystPassword === "",
    "Identifiants de démonstration analyste absents",
  );

  test("dispose des droits d’exploitation sans l’administration", async ({
    page,
  }) => {
    await signIn(page, analystEmail, analystPassword);

    // Import et remédiation sont ouverts à l'analyste…
    await page.goto("/scans/importer");
    await expect(
      page.getByRole("button", {
        name: "Utiliser le fichier de démonstration",
      }),
    ).toBeVisible();

    await page.goto("/rapports");
    await expect(
      page.getByRole("button", { name: "Générer le PDF" }),
    ).toBeEnabled();

    // …mais l'administration lui reste fermée.
    await page.goto("/administration");
    await expect(page.getByText("Accès restreint")).toBeVisible();
  });
});
