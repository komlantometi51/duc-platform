import { defineConfig, devices } from "@playwright/test";
/** Parcours complets sur la version de production, avec la base locale. `npm run build` d'abord. */
export default defineConfig({
  testDir: "tests/e2e", globalSetup: "./tests/e2e/preparer.ts", timeout: 45000, expect: { timeout: 10000 }, workers: 3, fullyParallel: false, retries: 0,
  reporter: [["list"]], use: { baseURL: "http://localhost:3100", locale: "fr-FR", screenshot: "only-on-failure" },
  webServer: { command: "npx next start -p 3100", url: "http://localhost:3100/robots.txt", reuseExistingServer: true, timeout: 30000 },
  projects: [
    { name: "chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "edge", use: { ...devices["Desktop Edge"], channel: "msedge" } },
    { name: "telephone", use: { ...devices["Pixel 7"] } },
    { name: "tablette", use: { ...devices["Galaxy Tab S4"] }, testMatch: /acces|public/ },
  ],
});
