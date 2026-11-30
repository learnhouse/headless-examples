import { defineConfig } from "@playwright/test";

// Smoke tests against the built site served with its functions (wrangler).
// Needs network access to the LearnHouse API in wrangler.toml.
export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: process.env.BASE_URL || "http://localhost:3100" },
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "bun run preview", url: "http://localhost:3100/favicon.ico", reuseExistingServer: true, timeout: 120_000 },
});
