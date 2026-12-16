import { defineConfig } from "@playwright/test";
/** Tests de bout en bout sur la version compilée (`npm run build` au préalable), avec une base jetable « atalian_parcours » : la base de développement n'est jamais touchée. */
const port = 3410;
export default defineConfig({
  testDir: "tests/e2e", timeout: 60000, workers: 4, fullyParallel: false, reporter: [["list"]], forbidOnly: !!process.env.CI,
  use: { baseURL: `http://localhost:${port}`, locale: "fr-FR", timezoneId: "Europe/Paris", viewport: { width: 1440, height: 900 }, trace: "retain-on-failure", actionTimeout: 15000 },
  webServer: { command: "node tests/e2e/server.ts", url: `http://localhost:${port}/connexion`, timeout: 120000, reuseExistingServer: false },
  projects: [
    { name: "connexion", testMatch: /connexion\.setup\.ts/ },
    { name: "lecture", testMatch: /(acces|interface)\.spec\.ts/, dependencies: ["connexion"] },
    { name: "parcours", testMatch: /parcours\.spec\.ts/, dependencies: ["lecture"] },
  ],
});
