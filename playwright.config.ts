import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests run against the production build (`npm run build` first).
 * They use the Chrome already installed on the machine (channel "chrome"),
 * so no browser download is needed. Set PW_CHANNEL=msedge to use Edge.
 *
 * e2e/public.spec.ts, a11y.spec.ts and security.spec.ts need no services.
 * e2e/vitals.spec.ts measures LCP and CLS (npm run e2e:vitals).
 * e2e/journeys.spec.ts runs only when E2E_JOURNEYS=1 and Supabase keys are set
 * (see README → Testing).
 */
const PORT = Number(process.env.PW_PORT ?? 3200);
const channel = process.env.PW_CHANNEL ?? "chrome";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // A production server on a laptop slows down with too many pages at once.
  workers: process.env.CI ? 2 : 4,
  reporter: [["list"]],
  timeout: 45_000,
  use: {
    baseURL: process.env.PW_BASE_URL ?? `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel }, testIgnore: /vitals/ },
    { name: "mobile", use: { ...devices["Pixel 7"], channel }, grep: /@responsive/, testIgnore: /vitals/ },
    // Timing measurements: run on their own, one page at a time (npm run e2e:vitals),
    // because parallel pages compete for the CPU and skew the numbers.
    { name: "vitals", use: { ...devices["Desktop Chrome"], channel }, testMatch: /vitals\.spec\.ts/ },
  ],
  webServer: process.env.PW_BASE_URL
    ? undefined
    : { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: true, timeout: 120_000 },
});
