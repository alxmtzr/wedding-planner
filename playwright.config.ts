import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Optional user-space libraries/fonts for minimal headless Linux environments without root.
const localLibs = path.join(os.homedir(), ".local/playwright-libs/usr/lib/x86_64-linux-gnu");
const localFontConfig = path.join(os.homedir(), ".local/playwright-libs/fonts.conf");

const extraBrowserEnv: Record<string, string> = {};
if (fs.existsSync(localLibs)) {
  extraBrowserEnv.LD_LIBRARY_PATH = [localLibs, process.env.LD_LIBRARY_PATH]
    .filter(Boolean)
    .join(":");
}
if (fs.existsSync(localFontConfig)) {
  extraBrowserEnv.FONTCONFIG_FILE = localFontConfig;
}

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3188",
    locale: "de-DE",
    trace: "retain-on-failure",
    launchOptions:
      Object.keys(extraBrowserEnv).length > 0
        ? { env: { ...process.env, ...extraBrowserEnv } }
        : undefined,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: "rm -f /tmp/wp-playwright-e2e.db* && pnpm dev -p 3188",
        url: "http://localhost:3188/api/health",
        reuseExistingServer: false,
        env: {
          DATABASE_PATH: "/tmp/wp-playwright-e2e.db",
        },
      },
});
