import { defineConfig, devices } from "@playwright/test";

const apiPort = Number(process.env.E2E_API_PORT || 8000);
const webPort = Number(process.env.E2E_WEB_PORT || 5173);
const apiUrl = `http://127.0.0.1:${apiPort}`;
const webUrl = `http://127.0.0.1:${webPort}`;
const isolatedPorts = Boolean(process.env.E2E_API_PORT || process.env.E2E_WEB_PORT);
const isolatedDatabaseUrl =
  isolatedPorts || process.env.E2E_DATABASE_URL
    ? process.env.E2E_DATABASE_URL ||
      "postgresql+psycopg://stratos:stratos@127.0.0.1:5432/stratos_e2e"
    : undefined;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: {
    timeout: 12_000,
  },
  reporter: [["list"]],
  use: {
    baseURL: webUrl,
    trace: "retain-on-failure",
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: `uv run --directory ../backend uvicorn app.main:app --host 127.0.0.1 --port ${apiPort}`,
      ...(isolatedDatabaseUrl
        ? {
            env: {
              ...process.env,
              DATABASE_URL: isolatedDatabaseUrl,
            },
          }
        : {}),
      url: `${apiUrl}/health`,
      reuseExistingServer: !process.env.CI && !isolatedPorts && !process.env.E2E_DATABASE_URL,
      timeout: 60_000,
    },
    {
      command: `npm exec vite -- --host 127.0.0.1 --port ${webPort} --strictPort`,
      env: {
        ...process.env,
        VITE_API_TARGET: apiUrl,
        VITE_DEV_PORT: String(webPort),
      },
      url: `${webUrl}/login`,
      reuseExistingServer: !process.env.CI && !isolatedPorts,
      timeout: 60_000,
    },
  ],
});
