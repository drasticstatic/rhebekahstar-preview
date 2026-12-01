import { expect, test } from "@playwright/test";
import { HOLDING, RIDE } from "../playwright.config";
import { standInMicrophone } from "./standin-mic";

/*
 * The voice. The page's request for a microphone is answered by a stand-in
 * made inside the page that hums an A (tests/standin-mic.ts), so nothing here
 * touches a real microphone or puts a question on anybody's screen.
 */

test("Sing to the sky hears the note, names it, and lets go when asked", async ({ page }) => {
  const left: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(RIDE) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) left.push(r.url());
  });
  await standInMicrophone(page);
  await page.goto(`${RIDE}/room/`);
  const sing = page.locator(".sing");
  await expect(sing.locator(".hum-note")).toContainText("Nothing is recorded, kept or sent.");

  await sing.getByRole("button", { name: "Hum or sing one note" }).click();
  await expect(sing.locator(".hum-note")).toHaveText("You are singing A.", { timeout: 20_000 });

  /* It asked once, and only for sound. */
  const asked = await page.evaluate(() => (window as unknown as { __micAsked: MediaStreamConstraints[] }).__micAsked);
  expect(asked).toHaveLength(1);
  expect(asked[0].video).toBeUndefined();

  await sing.getByRole("button", { name: "Stop listening" }).click();
  await expect(sing.locator(".hum-note")).toContainText("Nothing is recorded, kept or sent.");
  /* The sound it heard went nowhere. */
  expect(left).toEqual([]);
});

test("the holding page's hum brightens the star and the lamps", async ({ page }) => {
  const left: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(HOLDING) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) left.push(r.url());
  });
  await standInMicrophone(page);
  await page.goto(`${HOLDING}/`);
  await page.getByRole("button", { name: "Hum a note" }).click();
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--hum").trim()), { timeout: 20_000 })
    .toBe("1");
  await page.getByRole("button", { name: "Stop listening" }).click();
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--hum").trim()))
    .toBe("0");
  expect(left).toEqual([]);
});
