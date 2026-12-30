import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Optional local settings. In CI the values come from the environment instead.
if (existsSync(".env")) process.loadEnvFile(".env");

const isCi = Boolean(process.env["CI"]);

export default defineConfig({
  testDir: "./tests",

  // Tests inside a file run in order in one worker: the measurement specs collect their
  // results into one report, and two workers would each write their own half.
  fullyParallel: false,

  // A leftover `test.only` must never reach the main branch.
  forbidOnly: isCi,

  // No retries. A retry hides instability; the policy is to find the cause.
  retries: 0,

  // The application under test is one API process on this machine: with many workers the answers
  // slow down until the waits run out. Two on the host, one in CI.
  workers: isCi ? 1 : 2,

  expect: { timeout: 10_000 },

  reporter: [["list"], ["html", { open: "never" }]],

  use: {
    baseURL: process.env["TOOLSHOP_UI_URL"] ?? "http://localhost:4200",

    // The application marks its elements with `data-test`, not Playwright's default `data-testid`.
    testIdAttribute: "data-test",

    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
