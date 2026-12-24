import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL || "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
  ],
  ...(process.env.E2E_SERVER_READY === "1"
    ? {}
    : {
        webServer: {
          command: "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3100",
          url: baseURL,
          reuseExistingServer: false,
          timeout: 60_000,
          env: {
            DISCORD_MOCK_MODE: "true",
            APP_DATA_DIR: "./.tmp-e2e-data",
            APP_LOGS_DIR: "./.tmp-e2e-logs",
          },
        },
      }),
});
