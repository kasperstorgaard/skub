import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL;
if (!baseURL) throw new Error("E2E_BASE_URL is required");

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: ".",
  // Page tests beside their pages, journeys in e2e/
  testMatch: ["e2e/*_test.ts", "src/pages/**/_e2e/*_test.ts"],
  // Per attempt: a flaky test's failed first attempt keeps its trace
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  projects: [
    {
      name: "mobile",
      use: { ...devices["iPhone 15"] },
      grepInvert: /@desktop-only|@nojs-only|@offline/,
    },
    {
      // Playwright's WebKit fails every navigation under setOffline
      name: "mobile-offline",
      use: { ...devices["Pixel 7"] },
      grep: /@offline/,
    },
    {
      name: "desktop-nojs",
      use: { ...devices["Desktop Chrome"], javaScriptEnabled: false },
      grepInvert: /@js-only|@mobile-only|@offline/,
    },
  ],
});
