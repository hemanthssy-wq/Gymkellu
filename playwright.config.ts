import { defineConfig, devices } from "@playwright/test";

process.loadEnvFile(".env.local");

// These tests delete all accounts first, so they only ever run on a local Supabase.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) {
  throw new Error("The browser tests erase data. Point .env.local at a local Supabase (npx supabase start) to run them.");
}

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 1,
  reporter: "list",
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure", ...devices["Pixel 7"], launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  webServer: { command: "npm run build && npm start", url: "http://localhost:3000/login", reuseExistingServer: true, timeout: 180_000 },
});
