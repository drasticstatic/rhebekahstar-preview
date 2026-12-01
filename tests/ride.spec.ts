import { expect, test, type Page } from "@playwright/test";
import { RIDE } from "../playwright.config";

/*
 * The ride (the preview face). Each test says in its name what a person
 * would check by hand.
 */

/** Collect anything that should never happen on a page: an error, or a request to another website. */
function watch(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`page: ${e.message}`));
  page.on("request", (r) => {
    const url = r.url();
    if (!url.startsWith(RIDE) && !url.startsWith("data:") && !url.startsWith("blob:")) problems.push(`left the site: ${url}`);
  });
  return problems;
}

async function nothingKept(page: Page) {
  const kept = await page.evaluate(() => ({ cookies: document.cookie, local: localStorage.length, session: sessionStorage.length }));
  expect(kept).toEqual({ cookies: "", local: 0, session: 0 });
}

test("the road opens, top to bottom, with no error and no request to anywhere else", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("There's room in the car.");
  await expect(page.locator(".preview-ribbon")).toContainText("A preview.");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en-NZ");

  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 700) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(60);
  }
  await expect(page.locator("#circles")).toContainText("Missionaries of Magic");
  expect(problems).toEqual([]);
  await nothingKept(page);
});

test("every link to a part of the page has a part to go to", async ({ page }) => {
  await page.goto("/");
  const missing = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"))
      .map((a) => a.getAttribute("href") ?? "")
      .filter((href) => href.includes("#"))
      .map((href) => href.slice(href.indexOf("#") + 1))
      .filter((id) => id && !document.getElementById(id)),
  );
  expect(missing).toEqual([]);
});

test("the dashboard changes the sky, the lights and the sound, and keeps nothing", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  const html = page.locator("html");

  await page.locator('[data-control="sky"]').click();
  await expect(html).toHaveAttribute("data-scheme", "daybreak");
  await page.locator('[data-control="sky"]').click();
  await expect(html).toHaveAttribute("data-scheme", "night");

  /* Dipped, then full beam, which opens the glovebox. */
  await page.locator('[data-control="lights"]').click();
  await expect(html).toHaveAttribute("data-lights", "full");
  await expect(page.locator("dialog#glovebox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog#glovebox")).toBeHidden();
  await page.locator('[data-control="lights"]').click();
  await expect(html).toHaveAttribute("data-lights", "down");
  await page.locator('[data-control="lights"]').click();
  await expect(html).toHaveAttribute("data-lights", "dipped");

  const sound = page.locator('[data-control="sound"]');
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");

  expect(problems).toEqual([]);
  await nothingKept(page);
});

test("the glovebox opens with a key, holds the keyboard, and closes with Escape", async ({ page }) => {
  await page.goto("/");
  await page.locator("h1").click();
  await page.keyboard.press("g");
  const box = page.locator("dialog#glovebox");
  await expect(box).toBeVisible();
  for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest("#glovebox"))).toBe(true);

  const names = box.getByRole("switch", { name: /Names beside the bright stars/ });
  await names.focus();
  await page.keyboard.press("Space");
  await expect(names).toHaveAttribute("aria-checked", "true");

  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
});

test("the lookout tells a figure's note when it is chosen", async ({ page }) => {
  await page.goto("/#lookout");
  await page.locator("#lookout").getByRole("button", { name: "Scorpius" }).click();
  await expect(page.locator("#lookout .field-note")).toContainText("Antares");
  await page.locator("#lookout").getByRole("button", { name: "The Hitchhiker" }).click();
  await expect(page.locator("#lookout .field-note")).toContainText("This one is you.");
});

test("with reduced motion nothing is hidden and nothing moves", async ({ page }, info) => {
  test.skip(info.project.name !== "reduced", "this is the reduced-motion check");
  await page.goto("/");
  await expect(page.locator("#ride")).not.toHaveAttribute("data-live", "");
  /* Every word of the fading paragraph is there, at full strength. */
  const faint = await page.evaluate(
    () => Array.from(document.querySelectorAll<HTMLElement>(".fading span")).filter((s) => getComputedStyle(s).opacity !== "1").length,
  );
  expect(faint).toBe(0);
  const seconds = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".car-drawn")!).animationDuration));
  expect(seconds).toBeLessThan(0.01);
  await page.mouse.move(600, 300);
  await page.mouse.move(900, 500, { steps: 12 });
  expect(await page.locator("canvas.stardust").count()).toBe(0);
});

test("with motion the three hours are held in place as the page moves", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one condition is enough");
  await page.goto("/");
  await expect(page.locator("#ride")).toHaveAttribute("data-live", "");
});

test("the time machine lists every version, and says which one this is", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Earlier versions" }).click();
  const box = page.locator("dialog.time-machine");
  await expect(box).toBeVisible();
  await expect(box.locator("li[data-now]")).toContainText("You are here");
  await expect(box.getByRole("link", { name: "The first ride" })).toHaveAttribute("href", /earlier\/first-ride\/$/);
  await expect(box.getByRole("link", { name: "The first draft" })).toHaveAttribute("href", /earlier\/first-draft\/$/);
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
});

test("no page scrolls sideways at 320 pixels wide", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  for (const path of ["/", "/room/"]) {
    await page.goto(path);
    await page.waitForTimeout(400);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(wide, path).toBeLessThanOrEqual(321);
  }
});

test("the Room can be sat in and left, and ends on the glass of water", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/room/");
  await expect(page.locator("h1")).toHaveText("The room");
  await page.getByRole("button", { name: "Sit", exact: true }).click();
  await page.getByRole("button", { name: "No clock" }).click();
  await page.getByRole("button", { name: "Begin" }).click();
  await expect(page.locator(".room")).toHaveAttribute("data-sitting", "");
  await page.getByRole("button", { name: "Leave the room as it is" }).click();
  await expect(page.locator(".room-end")).toContainText("Have a big glass of water.");
  expect(problems).toEqual([]);
  await nothingKept(page);
});

test("the drawn car is in the page, and is what is seen wherever the scene is not", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.locator(".car-still")).toBeAttached();
  if (info.project.name === "desktop") {
    /*
     * A computer is about to be given the scene, so the drawn car keeps off the road for the scene's car to arrive
     * on. This machine has no graphics chip: the scene cannot keep up and steps down, and the drawn car comes back.
     */
    await expect(page.locator(".car-still")).toBeVisible({ timeout: 40_000 });
    await expect(page.locator("html")).not.toHaveAttribute("data-car", "away");
    return;
  }
  /* Reduced motion, a phone, and a browser without 3D: the drawing is there from the start, or as soon as the page has looked. */
  await expect(page.locator(".car-still")).toBeVisible();
  if (info.project.name === "no-3d") {
    /* No scene in three.js here: the page never says it has one, and the drawing stays. */
    await page.waitForTimeout(4000);
    await expect(page.locator("html")).not.toHaveAttribute("data-scene", "3d");
    await expect(page.locator(".car-still")).toBeVisible();
  }
});

test("a phone keeps the drawing until the scene is asked for", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phones and tablets only");
  const problems = watch(page);
  await page.goto("/");
  await page.waitForTimeout(3000);
  await expect(page.locator("html")).not.toHaveAttribute("data-road", "3d");
  await expect(page.locator(".car-still")).toBeVisible();
  const ask = page.locator(".scene-ask button");
  if (await ask.count()) {
    await expect(ask).toHaveText("See the road in 3D");
    await ask.click();
    /* It comes, or this machine cannot draw it and the drawing stays. Either way the offer is not left hanging. */
    await expect(ask).toHaveCount(0, { timeout: 40_000 });
  }
  expect(problems).toEqual([]);
});

test("a computer is not asked: it is given the scene, or the drawing", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one condition is enough");
  await page.goto("/");
  await page.waitForTimeout(1500);
  await expect(page.locator(".scene-ask")).toHaveCount(0);
});

test("with scripts switched off the words, the car and the way to write are all there", async ({ browser }, info) => {
  test.skip(info.project.name !== "desktop", "one condition is enough");
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${RIDE}/`);
  await expect(page.locator("h1")).toHaveText("There's room in the car.");
  await expect(page.locator(".car-still")).toBeVisible();
  await expect(page.locator("ol.steps li")).toHaveCount(4);
  await expect(page.locator("#rules")).toContainText("Three hours.");
  await expect(page.locator(".fading").first()).toBeVisible();
  await context.close();
});
