import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { HOLDING } from "../playwright.config";

/*
 * The holding page: what every address shows while `ready` is false. It must
 * say a ride is on its way, say who set the place up, and carry none of the
 * ride itself.
 */
test.use({ baseURL: `${HOLDING}/` });

const phrases = readFileSync("scripts/teaser-sentinels.txt", "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"));

for (const path of ["/", "/room/", "/off-the-road/", "/about/", "/work/", "/contact/"]) {
  test(`${path} shows the holding page and nothing of the ride`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(m.text());
    });
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("request", (r) => {
      if (!r.url().startsWith(HOLDING) && !r.url().startsWith("data:")) problems.push(`left the site: ${r.url()}`);
    });

    await page.goto(path);
    await expect(page.locator("h1")).toHaveText("A ride is on its way.");
    await expect(page.locator("html")).toHaveAttribute("data-face", "holding");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator(".holding-gift")).toContainText("Christopher W");
    expect(await page.locator("canvas").count()).toBe(0);

    const words = await page.content();
    for (const phrase of phrases) expect(words, `the holding page carries "${phrase}"`).not.toContain(phrase);

    expect(problems).toEqual([]);
    const kept = await page.evaluate(() => ({ cookies: document.cookie, local: localStorage.length, session: sessionStorage.length }));
    expect(kept).toEqual({ cookies: "", local: 0, session: 0 });
  });
}

test("an address that does not exist shows the holding page too", async ({ page }) => {
  const answer = await page.goto("/no-such-page/");
  expect(answer?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveText("A ride is on its way.");
});

test("the holding page links to the preview and says what the hum does before it listens", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "See it being built" })).toHaveAttribute("href", /rhebekahstar-preview/);
  await expect(page.getByRole("button", { name: "Hum a note" })).toBeVisible();
  await expect(page.locator(".hum-note")).toContainText("Nothing is recorded, kept or sent.");
});

test("the holding page names no picture of the ride for a shared link", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveCount(0);
});
