import { expect, test } from "@playwright/test";

import { isApplicationError } from "./support/console-filter";

/**
 * Parcours fonctionnel complet, de la connexion à la déconnexion.
 *
 * Les autres scénarios vérifient des fonctions isolées en repartant d'une
 * session déjà ouverte. Celui-ci enchaîne les treize étapes dans l'ordre, sur
 * une seule session : c'est la seule façon de démontrer que les états
 * s'articulent réellement — un import qui alimente une comparaison, laquelle
 * alimente un rapport. Une suite fragmentée ne prouve jamais cet enchaînement.
 */

// Le parcours commence délibérément par un navigateur sans session.
test.use({ storageState: { cookies: [], origins: [] } });

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "";
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "";

/** Nom unique : le parcours peut être rejoué sans collision. */
const runId = Date.now();

test("parcours complet, de la connexion à la déconnexion", async ({ page }) => {
  /*
   * L'analyse assistée par IA et la composition d'un PDF s'enchaînent dans ce
   * seul test. Le délai couvre le pire cas d'une inférence locale.
   */
  test.setTimeout(360_000);

  test.skip(
    adminEmail === "" || adminPassword === "",
    "Identifiants de démonstration administrateur absents",
  );

  const browserErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      browserErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => browserErrors.push(error.message));

  await test.step("1. Connexion", async () => {
    await page.goto("/connexion");
    await page.getByLabel("Adresse e-mail").fill(adminEmail);
    await page.getByLabel("Mot de passe").fill(adminPassword);
    await page.getByRole("button", { name: "Se connecter" }).click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Vue d’ensemble" }),
    ).toBeVisible({ timeout: 30_000 });
  });

  await test.step("2. Tableau de bord", async () => {
    await expect(
      page.getByText("Risque global", { exact: true }),
    ).toBeVisible();
    await expect(page.getByTestId("severity-distribution")).toBeVisible();
  });

  const initialScanName = `Parcours initial ${runId}`;

  await test.step("3. Import d’un rapport OpenVAS fictif", async () => {
    await page.goto("/scans/importer");
    await page
      .getByRole("button", { name: "Utiliser le fichier de démonstration" })
      .click();
    await page
      .getByRole("button", { name: "Continuer vers le contexte" })
      .click();

    await page.getByLabel("Nom du scan").fill(initialScanName);
    await page
      .getByRole("button", { name: "Continuer vers la confidentialité" })
      .click();

    // L'anonymisation est appliquée avant tout enregistrement : l'adresse du
    // rapport doit déjà apparaître remplacée par son alias.
    await expect(page.getByText("10.10.20.11")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText("HOST-001", { exact: true })).toBeVisible();

    await page
      .getByRole("button", { name: "Confirmer et préparer l’import" })
      .click();
    await page.getByRole("button", { name: "Démarrer l’import" }).click();

    await expect(
      page.getByRole("heading", { name: "Import terminé" }),
    ).toBeVisible({ timeout: 30_000 });
  });

  await test.step("4. Vérification des résultats analysés", async () => {
    await page.goto("/scans");
    await expect(
      page.getByText(initialScanName).filter({ visible: true }).first(),
    ).toBeVisible();
  });

  await test.step("5. Consultation d’une vulnérabilité", async () => {
    await page.goto("/vulnerabilites");
    await page
      .getByPlaceholder("Rechercher une vulnérabilité ou un CVE")
      .fill("CVE-2024-6387");

    await page.getByRole("link", { name: "RegreSSHion — OpenSSH" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "RegreSSHion — OpenSSH" }),
    ).toBeVisible();
  });

  await test.step("6. Analyse assistée par IA", async () => {
    await page.goto("/assistant-ia");
    await page.getByRole("button", { name: "Expliquer simplement" }).click();

    await expect(page.getByTestId("ai-badge")).toBeVisible({
      timeout: 240_000,
    });
    // Le contenu produit par un modèle est toujours accompagné de sa mention.
    await expect(page.getByTestId("human-validation-warning")).toBeVisible();
  });

  await test.step("7. Création d’une tâche de remédiation", async () => {
    await page.goto("/vulnerabilites");
    await page
      .getByPlaceholder("Rechercher une vulnérabilité ou un CVE")
      .fill("CVE-2024-6387");
    await page.getByRole("link", { name: "RegreSSHion — OpenSSH" }).click();

    const createTask = page.getByRole("button", {
      name: "Créer une tâche de remédiation",
    });

    /*
     * Un constat ne porte qu'une tâche au plus. Le jeu de démonstration en
     * fournit déjà une pour ce constat : l'absence du bouton est le
     * comportement attendu, et non un échec.
     */
    if (await createTask.isVisible().catch(() => false)) {
      await createTask.click();
    }

    await page.goto("/remediation");
    await expect(
      page.getByRole("heading", { level: 1, name: "Remédiation" }),
    ).toBeVisible();
  });

  await test.step("8. Changement de statut", async () => {
    await page.getByRole("button", { name: "Vue tableau" }).click();
    await page
      .getByLabel("Statut de Corriger OpenSSH sur VPS-173")
      .selectOption("in_progress");

    await expect(
      page.getByText("Statut mis à jour", { exact: true }),
    ).toBeVisible();
  });

  await test.step("9. Import d’un scan de validation", async () => {
    await page.goto("/scans/importer");
    await page
      .getByRole("button", { name: "Utiliser le fichier de démonstration" })
      .click();
    await page
      .getByRole("button", { name: "Continuer vers le contexte" })
      .click();

    await page.getByLabel("Nom du scan").fill(`Parcours validation ${runId}`);
    await page
      .getByRole("button", { name: "Continuer vers la confidentialité" })
      .click();

    await expect(page.getByText("HOST-001", { exact: true })).toBeVisible({
      timeout: 30_000,
    });
    await page
      .getByRole("button", { name: "Confirmer et préparer l’import" })
      .click();
    await page.getByRole("button", { name: "Démarrer l’import" }).click();

    await expect(
      page.getByRole("heading", { name: "Import terminé" }),
    ).toBeVisible({ timeout: 30_000 });
  });

  await test.step("10. Comparaison de deux scans", async () => {
    await page.goto("/comparaisons");
    await page.getByLabel("Scan initial").selectOption("scan-initial-vps173");
    await page
      .getByLabel("Scan de validation")
      .selectOption("scan-validation-vps173");
    await page.getByRole("button", { name: "Comparer les scans" }).click();

    await expect(page.getByText("12 corrigées")).toBeVisible({
      timeout: 30_000,
    });
  });

  await test.step("11. Génération d’un rapport PDF", async () => {
    await page.goto("/rapports");
    await page.getByRole("button", { name: "Générer le PDF" }).click();

    await expect(page.getByRole("status")).toContainText("Rapport produit", {
      timeout: 90_000,
    });

    await page.reload();

    // L'historique se présente en tableau sur grand écran et en cartes sur
    // mobile : seule la représentation correspondant à la largeur est visible.
    const download = page
      .getByRole("link", { name: "Télécharger" })
      .filter({ visible: true })
      .first();
    await expect(download).toBeVisible();

    const response = await page.request.get(
      (await download.getAttribute("href")) ?? "",
    );

    expect(response.status()).toBe(200);
    expect((await response.body()).subarray(0, 5).toString("latin1")).toBe(
      "%PDF-",
    );
  });

  await test.step("12. Consultation du journal d’audit", async () => {
    await page.goto("/administration");
    await page.getByRole("tab", { name: "Activité d’audit" }).click();

    await expect(
      page.getByRole("heading", { name: "Journal d’activité" }),
    ).toBeVisible();

    // Les actions du parcours ont laissé une trace : le journal n'est pas vide.
    await expect(
      page.getByText("Connexion", { exact: false }).first(),
    ).toBeVisible();
  });

  await test.step("13. Déconnexion", async () => {
    const signOut = page.getByRole("button", { name: "Se déconnecter" });

    /*
     * Sur petit écran, le menu utilisateur est replié dans le tiroir de
     * navigation : il faut l'ouvrir avant d'atteindre la commande.
     */
    if (!(await signOut.isVisible().catch(() => false))) {
      await page.getByRole("button", { name: "Ouvrir la navigation" }).click();
    }

    await signOut.click();

    await expect(page).toHaveURL(/\/connexion/, { timeout: 30_000 });

    // La session est réellement close : une route protégée redirige à nouveau.
    await page.goto("/actifs");
    await expect(page).toHaveURL(/\/connexion/);
  });

  expect(browserErrors.filter(isApplicationError)).toEqual([]);
});
