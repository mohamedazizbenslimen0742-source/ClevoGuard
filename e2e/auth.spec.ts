import { expect, test, type Page } from "@playwright/test";

// Ces scénarios partent volontairement d'un navigateur sans session.
test.use({ storageState: { cookies: [], origins: [] } });

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "";
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "";
const viewerEmail = process.env.SEED_VIEWER_EMAIL ?? "";
const viewerPassword = process.env.SEED_VIEWER_PASSWORD ?? "";

/**
 * Les tentatives infructueuses incrémentent un compteur de verrouillage
 * persistant. Elles visent donc le compte analyste, qui ne sert ni à
 * l'ouverture de session partagée ni aux scénarios de rôle.
 */
const lockoutSafeEmail =
  process.env.SEED_ANALYST_EMAIL ?? "marc.dubois@demo.clevoguard.fr";

async function signIn(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

/**
 * Attend la fin de la redirection consécutive à la connexion. Sans cette
 * attente, une navigation immédiate entrerait en concurrence avec la Server
 * Action encore en vol et retomberait sur la page de connexion.
 */
async function signInAndWait(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await signIn(page, email, password);
  // La dérivation scrypt est volontairement coûteuse et le serveur de
  // développement compile la route à la demande : l'attente est allongée pour
  // ne pas transformer cette latence attendue en test instable.
  await expect(
    page.getByRole("heading", { level: 1, name: "Vue d’ensemble" }),
  ).toBeVisible({ timeout: 30_000 });
}

/** Le pied de barre latérale est masqué derrière le tiroir sur mobile. */
async function openNavigationIfCollapsed(page: Page): Promise<void> {
  const menuButton = page.getByRole("button", { name: "Ouvrir la navigation" });

  if (await menuButton.isVisible()) await menuButton.click();
}

test.describe("authentification", () => {
  test("redirige une route protégée vers la page de connexion", async ({
    page,
  }) => {
    await page.goto("/vulnerabilites");

    await expect(page).toHaveURL(/\/connexion/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Connexion à votre espace" }),
    ).toBeVisible();
  });

  test("conserve la destination demandée dans l’URL", async ({ page }) => {
    await page.goto("/remediation");

    await expect(page).toHaveURL(/next=%2Fremediation/);
  });

  test("refuse des identifiants erronés sans révéler l’existence du compte", async ({
    page,
  }) => {
    // Le locator est restreint au formulaire : Next.js expose lui aussi un
    // conteneur `role="alert"` pour l'annonce de navigation.
    const formAlert = page
      .getByRole("alert")
      .filter({ hasText: "Identifiants" });

    await signIn(page, lockoutSafeEmail, "mauvais-mot-de-passe");
    await expect(formAlert).toContainText("Identifiants invalides");
    const withKnownAccount = await formAlert.textContent();

    // Une adresse inconnue doit produire exactement le même message.
    await signIn(page, "inconnu@demo.clevoguard.fr", "mauvais-mot-de-passe");
    await expect(formAlert).toContainText("Identifiants invalides");

    expect(await formAlert.textContent()).toBe(withKnownAccount);
  });

  test("connecte puis déconnecte un administrateur", async ({ page }) => {
    await signInAndWait(page, adminEmail, adminPassword);

    await openNavigationIfCollapsed(page);
    await page.getByRole("button", { name: "Se déconnecter" }).first().click();

    // La déconnexion révoque la session en base et journalise l'événement avant
    // de rediriger : l'attente couvre cet aller-retour serveur.
    await expect(page).toHaveURL(/\/connexion/, { timeout: 30_000 });

    // La session est bien close : la route protégée redirige de nouveau.
    await page.goto("/");
    await expect(page).toHaveURL(/\/connexion/);
  });

  test("refuse l’administration à un profil lecteur", async ({ page }) => {
    test.skip(
      viewerEmail === "" || viewerPassword === "",
      "Identifiants de démonstration lecteur absents",
    );

    await signInAndWait(page, viewerEmail, viewerPassword);

    await page.goto("/administration");

    await expect(page.getByText("Accès restreint")).toBeVisible();
    await expect(page.getByText("nora.benali@demo.clevoguard.fr")).toHaveCount(
      0,
    );
  });

  test("refuse un import à un visiteur non authentifié", async ({
    request,
  }) => {
    // La route d'API répond 401 plutôt que de rediriger : elle est exclue du
    // proxy de périphérie précisément pour rester lisible par un client HTTP.
    const response = await request.post("/api/scans/import/analyse", {
      multipart: {
        context: JSON.stringify({}),
        file: {
          buffer: Buffer.from("<report/>"),
          mimeType: "text/xml",
          name: "rapport.xml",
        },
      },
    });

    expect(response.status()).toBe(401);
  });

  test("refuse un import à un profil lecteur", async ({ page }) => {
    test.skip(
      viewerEmail === "" || viewerPassword === "",
      "Identifiants de démonstration lecteur absents",
    );

    await signInAndWait(page, viewerEmail, viewerPassword);

    // Le lecteur est authentifié mais ne détient pas la permission
    // `scan:import` : le contrôle serveur répond 403.
    const response = await page.request.post("/api/scans/import/analyse", {
      multipart: {
        context: JSON.stringify({
          assetId: "asset-vps-173",
          scanDate: "2026-08-04",
          scanName: "Tentative non autorisée",
          scanType: "VALIDATION",
        }),
        file: {
          buffer: Buffer.from("<report/>"),
          mimeType: "text/xml",
          name: "rapport.xml",
        },
      },
    });

    expect(response.status()).toBe(403);
  });

  test("refuse le téléchargement d’un rapport à un visiteur non authentifié", async ({
    request,
  }) => {
    // Connaître l'identifiant d'un rapport ne donne aucun droit : la route
    // revérifie la session avant de servir le moindre octet.
    const response = await request.get(
      "/api/reports/rapport-inexistant/download",
    );

    expect(response.status()).toBe(401);
  });

  test("ne divulgue pas l’existence d’un rapport d’une autre organisation", async ({
    page,
  }) => {
    test.skip(
      viewerEmail === "" || viewerPassword === "",
      "Identifiants de démonstration lecteur absents",
    );

    await signInAndWait(page, viewerEmail, viewerPassword);

    // La portée d'organisation est appliquée dans la requête elle-même : un
    // rapport étranger est indiscernable d'un rapport inexistant.
    const response = await page.request.get(
      "/api/reports/rapport-etranger/download",
    );

    expect(response.status()).toBe(404);
  });

  test("empêche un lecteur de modifier un statut de remédiation", async ({
    page,
  }) => {
    test.skip(
      viewerEmail === "" || viewerPassword === "",
      "Identifiants de démonstration lecteur absents",
    );

    await signInAndWait(page, viewerEmail, viewerPassword);
    await page.goto("/remediation");
    await page.getByRole("button", { name: "Vue tableau" }).click();

    await expect(
      page.getByLabel("Statut de Corriger OpenSSH sur VPS-173"),
    ).toBeDisabled();
  });
});
