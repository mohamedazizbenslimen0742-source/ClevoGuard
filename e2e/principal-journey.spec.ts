import { expect, test } from "@playwright/test";

import { isApplicationError } from "./support/console-filter";

test.describe("parcours analyste principal", () => {
  test("investigue les actifs, vulnérabilités et remédiations", async ({
    page,
  }) => {
    const browserErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning")
        browserErrors.push(message.text());
    });
    page.on("pageerror", (error) => browserErrors.push(error.message));

    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Vue d’ensemble" }),
    ).toBeVisible();
    // Le score de risque est désormais calculé à partir des données réelles :
    // un import effectué par un autre scénario le fait légitimement varier.
    // L'assertion porte donc sur la présence de l'indicateur, non sur sa valeur.
    await expect(
      page.getByText("Risque global", { exact: true }),
    ).toBeVisible();
    await expect(page.getByTestId("severity-distribution")).toBeVisible();

    await page.goto("/actifs");
    await page.getByPlaceholder("Rechercher un actif").fill("VPS-173");
    const assetDetails = page.getByRole("button", { name: "Voir VPS-173" });
    await expect(assetDetails).toBeVisible();
    await assetDetails.click();
    await expect(
      page.getByRole("dialog", { name: "Détail de VPS-173" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Fermer le détail" }).click();

    await page.goto("/vulnerabilites");
    await page
      .getByPlaceholder("Rechercher une vulnérabilité ou un CVE")
      .fill("CVE-2024-6387");
    await expect(
      page.getByRole("link", { name: "RegreSSHion — OpenSSH" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "RegreSSHion — OpenSSH" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "RegreSSHion — OpenSSH" }),
    ).toBeVisible();

    await page.goto("/remediation");
    await page.getByRole("button", { name: "Vue tableau" }).click();
    await page
      .getByLabel("Statut de Corriger OpenSSH sur VPS-173")
      .selectOption("in_progress");
    await expect(
      page.getByText("Statut mis à jour", { exact: true }),
    ).toBeVisible();

    expect(browserErrors.filter(isApplicationError)).toEqual([]);
  });

  test("importe réellement un rapport OpenVAS et consulte la comparaison", async ({
    page,
  }) => {
    await page.goto("/scans/importer");
    await page
      .getByRole("button", { name: "Utiliser le fichier de démonstration" })
      .click();
    await page
      .getByRole("button", { name: "Continuer vers le contexte" })
      .click();

    const scanName = `Import automatisé ${Date.now()}`;
    await page.getByLabel("Nom du scan").fill(scanName);
    await page
      .getByRole("button", { name: "Continuer vers la confidentialité" })
      .click();

    // L'aperçu provient de l'analyse réelle du fichier : l'adresse fictive du
    // rapport doit y apparaître, remplacée par un alias.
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

    // Le scan importé est réellement persisté : il apparaît dans la liste.
    // Le nom figure dans le tableau comme dans la carte responsive ; seule la
    // représentation correspondant à la largeur courante est visible.
    await page.goto("/scans");
    await expect(
      page.getByText(scanName).filter({ visible: true }).first(),
    ).toBeVisible();

    // La comparaison est désormais calculée à la demande : les deux scans du
    // même actif doivent être désignés explicitement.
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

  test("utilise les actions IA, rapports et réglages administratifs", async ({
    page,
  }) => {
    // Une génération locale sur processeur dépasse largement le délai par
    // défaut de Playwright : mesuré à environ 80 s avec qwen2.5:7b-instruct.
    test.setTimeout(240_000);

    await page.goto("/assistant-ia");
    await page.getByRole("button", { name: "Expliquer simplement" }).click();

    // L'analyse est réellement produite par le fournisseur configuré.
    await expect(page.getByTestId("ai-badge")).toBeVisible({
      timeout: 180_000,
    });
    await expect(page.getByTestId("human-validation-warning")).toBeVisible();

    await page.goto("/rapports");
    await page
      .getByRole("button", { name: "Prévisualiser le contenu" })
      .click();

    // L'aperçu provient du même instantané que le PDF : il porte donc les
    // mentions obligatoires du document, et non une maquette.
    await expect(
      page.getByRole("dialog", { name: "Aperçu — Rapport exécutif" }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("report-preview")).toContainText(
      "Validation humaine requise",
    );
    await expect(page.getByTestId("report-preview")).toContainText(
      "Méthodologie",
    );
    // La fermeture passe par le clavier : sur un petit écran, le contenu
    // défilant du dialogue peut recouvrir le bouton de fermeture.
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("dialog", { name: "Aperçu — Rapport exécutif" }),
    ).toBeHidden();

    await page.goto("/administration");
    await page.getByRole("tab", { name: "Rétention" }).click();
    await page
      .getByRole("button", { name: "Enregistrer la politique" })
      .click();
    await expect(
      page.getByText("Politique enregistrée", { exact: true }),
    ).toBeVisible();
  });

  test("produit un rapport PDF, le retrouve dans l’historique et le télécharge", async ({
    page,
  }) => {
    // La composition d'un document de plusieurs dizaines de pages dépasse le
    // délai par défaut de Playwright.
    test.setTimeout(120_000);

    await page.goto("/rapports");

    await page.getByRole("button", { name: "Générer le PDF" }).click();

    const notice = page.getByRole("status");
    await expect(notice).toContainText("Rapport produit", { timeout: 60_000 });
    await expect(notice).toContainText("page(s)");

    // L'entrée d'historique est réellement persistée : elle survit à un
    // rechargement complet de la page.
    await page.reload();

    /*
     * L'historique se présente en tableau sur grand écran et en cartes sur
     * mobile. Les assertions portent donc sur le contenu affiché, commun aux
     * deux représentations, plutôt que sur la structure de l'une d'elles.
     */
    await expect(
      page.getByText("Rapport exécutif").filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("Disponible").filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("Anonymisé").filter({ visible: true }).first(),
    ).toBeVisible();

    const downloadLink = page
      .getByRole("link", { name: "Télécharger" })
      .filter({ visible: true })
      .first();
    await expect(downloadLink).toBeVisible();

    // Le téléchargement renvoie les octets enregistrés lors de la génération,
    // et non un document recomposé à la volée.
    const href = await downloadLink.getAttribute("href");
    const response = await page.request.get(href ?? "");

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/pdf");
    expect(response.headers()["content-disposition"]).toContain(
      "clevoguard-rapport-executif",
    );

    const body = await response.body();
    expect(body.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  });

  test("régénère un rapport sans écraser le précédent", async ({ page }) => {
    test.setTimeout(180_000);

    await page.goto("/rapports");
    await page.getByRole("button", { name: "Générer le PDF" }).click();
    await expect(page.getByRole("status")).toContainText("Rapport produit", {
      timeout: 60_000,
    });

    await page.reload();

    /*
     * L'historique est un tableau sur grand écran et une liste de cartes sur
     * mobile. Le décompte porte donc sur les entrées visibles, quelle que soit
     * la représentation retenue à cette largeur.
     */
    const entries = page
      .getByText("Rapport exécutif")
      .filter({ visible: true });

    const entriesBefore = await entries.count();

    await page
      .getByRole("button", { name: "Régénérer" })
      .filter({ visible: true })
      .first()
      .click();

    // Une régénération ajoute une entrée : un rapport déjà diffusé ne doit
    // jamais changer de contenu sous les pieds de ceux qui l'ont reçu.
    await expect(async () => {
      expect(await entries.count()).toBeGreaterThan(entriesBefore);
    }).toPass({ timeout: 90_000 });
  });

  test("active une section administrative au clavier", async ({ page }) => {
    await page.goto("/administration");
    const retentionTab = page.getByRole("tab", { name: "Rétention" });

    await retentionTab.focus();
    await expect(retentionTab).toBeFocused();
    await page.keyboard.press("Enter");

    const savePolicy = page.getByRole("button", {
      name: "Enregistrer la politique",
    });
    await expect(savePolicy).toBeVisible();
    await savePolicy.focus();
    await expect(savePolicy).toBeFocused();
  });
});
