import { expect, test } from "@playwright/test";

/**
 * Contrôles de sécurité observés sur des réponses réelles.
 *
 * Ces vérifications portent sur ce que le serveur émet effectivement, et non
 * sur ce que la configuration prétend émettre : une politique correctement
 * écrite mais jamais appliquée serait indétectable autrement.
 */

test.describe("en-têtes de sécurité", () => {
  test("émet une politique de contenu à nonce sur une page", async ({
    page,
  }) => {
    const response = await page.goto("/");

    expect(response).not.toBeNull();

    const policy = response?.headers()["content-security-policy"] ?? "";

    expect(policy).toContain("default-src 'self'");
    expect(policy).toMatch(/script-src [^;]*'nonce-/);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'self'");
    expect(policy).toContain("form-action 'self'");
  });

  test("régénère le nonce à chaque requête", async ({ page }) => {
    // Un nonce constant serait devinable et n'offrirait plus aucune garantie.
    const first = (await page.goto("/"))?.headers()["content-security-policy"];
    const second = (await page.goto("/actifs"))?.headers()[
      "content-security-policy"
    ];

    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(first).not.toBe(second);
  });

  test("protège aussi l’écran de connexion", async ({ page }) => {
    // La page de connexion traite un mot de passe : elle a besoin de la même
    // politique que le reste de l'application.
    await page.context().clearCookies();

    const response = await page.goto("/connexion");
    const policy = response?.headers()["content-security-policy"] ?? "";

    expect(policy).toMatch(/script-src [^;]*'nonce-/);
  });

  test("émet les en-têtes constants sur les pages et les API", async ({
    page,
    request,
  }) => {
    const pageHeaders = (await page.goto("/"))?.headers() ?? {};
    const apiHeaders = (
      await request.get("/api/reports/inexistant/download")
    ).headers();

    for (const headers of [pageHeaders, apiHeaders]) {
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe(
        "strict-origin-when-cross-origin",
      );
      expect(headers["permissions-policy"]).toContain("camera=()");
      expect(headers["x-robots-tag"]).toContain("noindex");
    }
  });

  test("n’annonce pas la technologie du serveur", async ({ page }) => {
    const headers = (await page.goto("/"))?.headers() ?? {};

    expect(headers["x-powered-by"]).toBeUndefined();
  });

  test("n’émet qu’une seule politique de contenu", async ({ page }) => {
    // Deux en-têtes CSP feraient appliquer leur intersection par le
    // navigateur, ce qui casserait le rendu sans message clair.
    const response = await page.goto("/");
    const raw = (await response?.headerValue("content-security-policy")) ?? "";

    expect(raw.split("default-src")).toHaveLength(2);
  });
});

test.describe("cookie de session", () => {
  test("est inaccessible au script et limité au même site", async ({
    page,
  }) => {
    await page.goto("/");

    const cookies = await page.context().cookies();
    const session = cookies.find((cookie) =>
      cookie.name.toLowerCase().includes("session"),
    );

    expect(session).toBeDefined();
    // `httpOnly` ferme le vol par script ; `Lax` ferme la requête intersite
    // authentifiée, c'est-à-dire la CSRF classique par formulaire.
    expect(session?.httpOnly).toBe(true);
    expect(session?.sameSite).toBe("Lax");
  });

  test("n’est jamais lisible depuis le document", async ({ page }) => {
    await page.goto("/");

    const visible = await page.evaluate(() => document.cookie);

    expect(visible).not.toContain("session");
  });
});

test.describe("route de téléchargement", () => {
  test("résiste à une tentative de traversée de chemin", async ({ page }) => {
    await page.goto("/");

    for (const attempt of [
      "..%2F..%2F..%2Fetc%2Fpasswd",
      "..%5C..%5Cwindows%5Csystem32",
      "%2e%2e%2f%2e%2e%2f",
    ]) {
      const response = await page.request.get(
        `/api/reports/${attempt}/download`,
      );

      // Aucun document ne doit être servi : seul un refus est acceptable.
      expect(response.status()).not.toBe(200);
      expect(response.headers()["content-type"]).not.toContain(
        "application/pdf",
      );
    }
  });

  test("ne renvoie pas de détail interne dans une erreur", async ({ page }) => {
    await page.goto("/");

    const response = await page.request.get("/api/reports/inconnu/download");
    const body = await response.text();

    expect(response.status()).toBe(404);
    // Ni trace d'exécution, ni requête SQL, ni chemin de fichier.
    expect(body).not.toMatch(/at\s+\w+\s+\(/);
    expect(body).not.toMatch(/SELECT|INSERT|prisma/i);
    expect(body).not.toMatch(/[A-Z]:\\|\/home\/|\/var\//);
  });
});

test.describe("isolation des secrets", () => {
  test("aucun secret ne transite par une réponse réseau", async ({ page }) => {
    /*
     * Le paquet JavaScript est audité séparément par `audit:bundle`. Ce test
     * couvre l'autre voie de fuite : une réponse construite à l'exécution, que
     * l'analyse statique du paquet ne verrait pas.
     */
    const secrets = [
      process.env.SESSION_SECRET,
      process.env.ANONYMIZATION_SECRET,
      process.env.LLM_API_KEY,
      process.env.POSTGRES_PASSWORD,
      process.env.SEED_ADMIN_PASSWORD,
    ].filter(
      (value): value is string =>
        typeof value === "string" && value.length >= 8,
    );

    const leaks: string[] = [];

    page.on("response", (response) => {
      const type = response.headers()["content-type"] ?? "";

      if (!/json|javascript|html|text/.test(type)) return;

      void response
        .text()
        .then((body) => {
          for (const secret of secrets) {
            if (body.includes(secret)) leaks.push(response.url());
          }
        })
        .catch(() => {
          /* Une réponse déjà consommée n'est pas analysable : sans objet ici. */
        });
    });

    for (const path of ["/", "/administration", "/assistant-ia", "/rapports"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
    }

    expect(secrets.length).toBeGreaterThan(0);
    expect(leaks).toEqual([]);
  });

  test("l’administration n’expose jamais la clé du fournisseur", async ({
    page,
  }) => {
    await page.goto("/administration");
    await page.getByRole("tab", { name: "Fournisseur LLM" }).click();

    const content = (await page.locator("body").textContent()) ?? "";

    // Seuls le fournisseur, le modèle, l'état et un indice masqué sont
    // affichés — jamais la valeur elle-même.
    expect(content).not.toMatch(/\bsk-[A-Za-z0-9_-]{20,}/);

    const apiKey = process.env.LLM_API_KEY;

    if (typeof apiKey === "string" && apiKey.length >= 8) {
      expect(content).not.toContain(apiKey);
    }
  });
});

test.describe("mode démonstration", () => {
  test("annonce le mode exactement lorsqu’il est actif", async ({ page }) => {
    /*
     * L'invariant tient quel que soit le fournisseur configuré : le bandeau
     * doit apparaître si et seulement si les réponses sont simulées. Un
     * bandeau manquant tromperait l'utilisateur sur la nature du contenu ;
     * un bandeau affiché à tort discréditerait une analyse réelle.
     */
    await page.goto("/administration");
    await page.getByRole("tab", { name: "Fournisseur LLM" }).click();

    const banner = page.getByTestId("demonstration-mode-banner");
    const body = (await page.locator("body").textContent()) ?? "";
    const isMock = body.includes("clevoguard-mock");

    if (isMock) {
      await expect(banner).toBeVisible();
      await expect(banner).toContainText("sans aucun appel réseau");
    } else {
      await expect(banner).toHaveCount(0);
    }
  });
});

test.describe("limitation de débit", () => {
  test("bloque les tentatives de connexion répétées", async ({ browser }) => {
    // Un contexte neuf et une adresse inexistante : la fenêtre de limitation
    // est consommée sans verrouiller un compte de démonstration réel.
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();

    /*
     * Une seule adresse est visée : c'est ce que borne la fenêtre par couple
     * (origine, adresse). Faire varier l'adresse ouvrirait un compteur neuf à
     * chaque essai et ne testerait rien de cette limite-là.
     */
    const target = "inexistant@demo.clevoguard.fr";
    let throttled = false;

    await page.goto("/connexion");

    for (let attempt = 0; attempt < 14 && !throttled; attempt += 1) {
      await page.getByLabel("Adresse e-mail").fill(target);
      await page.getByLabel("Mot de passe").fill("MotDePasseIncorrect!123");
      await page.getByRole("button", { name: "Se connecter" }).click();

      /*
       * Attendre le message avant l'essai suivant est indispensable : relancer
       * immédiatement interromprait la Server Action en vol, et la tentative
       * n'atteindrait jamais le serveur ni son compteur.
       */
      // Next.js pose son propre `role="alert"` vide pour annoncer les
      // navigations : seule l'alerte porteuse de texte nous intéresse.
      const alert = page.getByRole("alert").filter({ hasText: /\S/ }).first();
      await expect(alert).toBeVisible({ timeout: 15_000 });

      throttled = ((await alert.textContent()) ?? "").includes(
        "Trop de tentatives de connexion",
      );
    }

    expect(throttled).toBe(true);

    await context.close();
  });
});
