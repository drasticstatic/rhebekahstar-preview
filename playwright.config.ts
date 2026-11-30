import { defineConfig, devices } from "@playwright/test";

/*
 * Smoke tests. They run against the two built faces of the site, each served
 * the way GitHub Pages serves it and each on its own port, so one face is
 * never tested against the other's files:
 *
 *   the preview (out/)            http://127.0.0.1:4173   tests/ride.spec.ts, tests/voice.spec.ts
 *   the holding page (out-holding/) http://127.0.0.1:4174   tests/holding.spec.ts
 *
 * Build both first:  npm run build:faces      Then:  npm run test:smoke
 *
 * Four conditions: a desktop, the same with reduced motion, a phone, and a
 * desktop with 3D switched off. A fifth, "voice", tests the listening with a
 * stand-in microphone made inside the page (tests/standin-mic.ts). It never
 * touches a real microphone, so it puts no question on anybody's screen.
 * Do not add the browser's own made-up-microphone options here: on a Mac they
 * still reach for the real device.
 */
export const RIDE = "http://127.0.0.1:4173";
export const HOLDING = "http://127.0.0.1:4174";

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  retries: 0,
  workers: 3,
  expect: { timeout: 12_000 },
  reporter: "list",
  use: { baseURL: `${RIDE}/`, trace: "retain-on-failure" },
  webServer: [
    { command: "node scripts/serve-out.mjs 4173", url: `${RIDE}/`, reuseExistingServer: false, timeout: 30_000 },
    { command: "node scripts/serve-out.mjs 4174 --dir out-holding", url: `${HOLDING}/`, reuseExistingServer: false, timeout: 30_000 },
  ],
  projects: [
    { name: "desktop", testIgnore: /voice\.spec/, use: { ...devices["Desktop Chrome"] } },
    { name: "reduced", testIgnore: /voice\.spec/, use: { ...devices["Desktop Chrome"], reducedMotion: "reduce" } },
    { name: "phone", testIgnore: /voice\.spec/, use: { ...devices["Pixel 7"] } },
    { name: "no-3d", testIgnore: /voice\.spec/, use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--disable-3d-apis"] } } },
    {
      name: "voice",
      testMatch: /voice\.spec/,
      use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } },
    },
  ],
});
