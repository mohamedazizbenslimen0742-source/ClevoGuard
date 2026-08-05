import "dotenv/config";

import { defineConfig, devices } from "@playwright/test";

/**
 * Les parcours s'exécutent avec une session administrateur ouverte une seule
 * fois par le projet « setup ». Les scénarios d'authentification repartent d'un
 * navigateur vierge en surchargeant `storageState` dans leur propre fichier.
 */
const ADMIN_STATE = "e2e/.auth/admin.json";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: "list",
  workers: 4,
  use: {
    baseURL: "http://127.0.0.1:3000",
    channel: "chromium",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"], storageState: ADMIN_STATE },
      dependencies: ["setup"],
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"], storageState: ADMIN_STATE },
      dependencies: ["setup"],
    },
  ],
});
