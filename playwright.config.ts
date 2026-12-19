import { defineConfig } from "@playwright/test";
const baseURL = process.env.DEMO_URL || "http://127.0.0.1:4173/";
export default defineConfig({
  timeout: process.env.DEMO_URL ? 75000 : 30000,
  expect: { timeout: process.env.DEMO_URL ? 30000 : 5000 },
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  use: { baseURL, trace: "retain-on-failure" },
  webServer: process.env.DEMO_URL
    ? undefined
    : {
        command: "npm run preview",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
      },
  reporter: "list",
});
