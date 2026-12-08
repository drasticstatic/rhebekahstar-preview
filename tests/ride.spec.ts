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
  /* The whole road is walked with the scene running. On a machine with no graphics chip that takes a while. */
  test.slow();
  const problems = watch(page);
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("There's room in the car.");
  await expect(page.locator(".preview-badge")).toHaveText("Preview");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en-NZ");

  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 700) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(60);
  }
  await expect(page.locator(".roads-end")).toContainText("The road goes on from here.");
  await expect(page.locator(".sign-off-line")).toContainText("MuchMusicMagickLOVEBlessings");
  expect(problems).toEqual([]);
  await nothingKept(page);
});

test("the lookout's page opens, top to bottom, with the programme under the sky", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/lookout/");
  await expect(page.locator("h1")).toHaveText("The lookout");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 700) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(60);
  }
  await expect(page.locator("#rules")).toContainText("Three hours.");
  await expect(page.locator("#circles")).toContainText("Missionaries of Magic");
  expect(problems).toEqual([]);
  await nothingKept(page);
});

test("every link to a part of a page has a part to go to", async ({ page }) => {
  /* Links to a part of another page are checked by scripts/check-links.py, which reads every page at once. */
  for (const path of ["/", "/lookout/", "/room/", "/off-the-road/"]) {
    await page.goto(path);
    const missing = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"))
        .map((a) => new URL(a.href, location.href))
        .filter((url) => url.origin === location.origin && url.pathname === location.pathname && url.hash.length > 1)
        .map((url) => url.hash.slice(1))
        .filter((id) => !document.getElementById(id)),
    );
    expect(missing, path).toEqual([]);
  }
});

test("the top bar marks the page being read", async ({ page }) => {
  for (const [path, name] of [
    ["/", "The road"],
    ["/lookout/", "The lookout"],
    ["/room/", "The Room"],
    ["/off-the-road/", "Off the road"],
  ]) {
    await page.goto(path);
    await expect(page.locator('.top-link[aria-current="page"]')).toHaveText(name);
    await expect(page.locator(".top-bar")).toHaveCSS("position", "fixed");
  }
});

test("how a ride is offered opens over the page, and closes again", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  const how = page.locator('dialog[data-panel="how"]');
  await expect(how).toBeHidden();
  await page.locator(".hero-acts").getByRole("link", { name: "How a ride is offered" }).click();
  await expect(how).toBeVisible();
  await expect(how.locator("h2")).toHaveText("Thumb out");
  await expect(how.locator("ol.steps li")).toHaveCount(4);
  await expect(page.locator("html")).toHaveAttribute("data-modal", "how");
  await page.keyboard.press("Escape");
  await expect(how).toBeHidden();
  await expect(page.locator("html")).not.toHaveAttribute("data-modal", "how");
  expect(problems).toEqual([]);
});

test("the list of places opens with a key, finds a place by its letters, and goes there", async ({ page }) => {
  await page.goto("/");
  await page.locator("h1").click();
  await page.keyboard.press("/");
  const list = page.locator('dialog[data-panel="goto"]');
  await expect(list).toBeVisible();
  await expect(page.locator("dialog#glovebox")).toBeHidden();
  /* The list starts on the page being read. Letters typed before it has the keyboard would go nowhere. */
  await expect(page.locator(":focus")).toHaveText("The road");
  await page.keyboard.type("rul");
  await expect(page.locator(":focus")).toHaveText("Rules of the road");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(":focus")).toHaveText("When Rhebe drives");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/lookout\/#drives$/);
  await expect(list).toBeHidden();
});

test("the support window opens from the foot of the page and takes nothing", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/room/");
  await page.locator(".ride-foot").getByRole("button", { name: "Support" }).click();
  const box = page.locator('dialog[data-panel="support"]');
  await expect(box).toBeVisible();
  await expect(box).toContainText("Nothing on this site takes a payment.");
  await expect(box).toContainText("there is nothing to send to");
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  expect(problems).toEqual([]);
  await nothingKept(page);
});

test("support and the source stay in reach above the dashboard on every page, and cover nothing", async ({ page }) => {
  const problems = watch(page);
  for (const path of ["/", "/lookout/", "/room/", "/off-the-road/"]) {
    await page.goto(path);
    const strip = page.locator(".foot-strip");
    await expect(strip).toHaveCSS("position", "fixed");
    await expect(strip.getByRole("button", { name: "Support" })).toBeVisible();
    await expect(strip.getByRole("link", { name: "Source on GitHub" })).toHaveAttribute("href", /^https:\/\/github\.com\//);

    /* It sits on the dashboard, inside the screen, and its words are inside it. */
    const at = await page.evaluate(() => {
      const box = (el: Element) => el.getBoundingClientRect();
      const strip = box(document.querySelector(".foot-strip")!);
      const words = Array.from(document.querySelectorAll(".foot-strip .foot-link")).map(box);
      return {
        strip: { top: strip.top, bottom: strip.bottom },
        dashTop: box(document.querySelector(".dashboard")!).top,
        wordsInside: words.every((w) => w.left >= 0 && w.right <= innerWidth && w.top >= strip.top - 1 && w.bottom <= strip.bottom + 1),
        /* On the road, the way in is on the first screen. Nothing of it may lie under the strip. */
        wayIn: Array.from(document.querySelectorAll(".hero-acts > *")).map((el) => box(el).bottom),
      };
    });
    expect(Math.abs(at.strip.bottom - at.dashTop), `${path}: the strip sits on the dashboard`).toBeLessThanOrEqual(1);
    expect(at.wordsInside, `${path}: the strip's words are inside it`).toBe(true);
    for (const bottom of at.wayIn) expect(bottom, `${path}: the way in is clear of the strip`).toBeLessThanOrEqual(at.strip.top);

    /* At the end of the page, the page's own foot is clear of it. */
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    const clear = await page.evaluate(
      () => document.querySelector(".ride-foot")!.getBoundingClientRect().bottom <= document.querySelector(".foot-strip")!.getBoundingClientRect().top + 1,
    );
    expect(clear, `${path}: the foot of the page is clear of the strip`).toBe(true);
  }
  expect(problems).toEqual([]);
  await nothingKept(page);
});

test("the strip is reached with the keyboard, and opens the support window from there", async ({ page }) => {
  await page.goto("/lookout/");
  /* Tab from the last thing at the foot of the page lands on the strip, which comes before the dashboard. */
  await page.locator(".ride-foot .foot-link").last().focus();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest(".foot-strip"))).toBe(true);
  await expect(page.locator(":focus")).toHaveText("Support");
  await page.keyboard.press("Enter");
  const box = page.locator('dialog[data-panel="support"]');
  await expect(box).toBeVisible();
  await expect(box).toContainText("Nothing on this site takes a payment.");
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  await page.locator(".foot-strip .foot-link").first().focus();
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveText("Source on GitHub");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest(".dashboard"))).toBe(true);
});

test("off the road is a place of its own, reached from the top bar or the list of places", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  const inBar = page.locator(".top-links").getByRole("link", { name: "Off the road" });
  if (await inBar.isVisible()) {
    await inBar.click();
  } else {
    /* A narrow screen: the menu opens the list of places, and it is there. */
    await page.locator(".top-menu").click();
    await page.locator('dialog[data-panel="goto"]').getByRole("link", { name: "Off the road" }).click();
  }
  await expect(page).toHaveURL(/\/off-the-road\/$/);
  await expect(page.locator("h1")).toHaveText("You have wandered off the road.");
  await expect(page.locator(".off-road")).toContainText("This is where a wrong address lands.");
  await expect(page.locator(".off-road")).toContainText("You are never lost here.");
  await expect(page.locator(".off-road .onward li")).toHaveCount(4);
  await expect(page.locator('.top-link[aria-current="page"]')).toHaveText("Off the road");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.locator(".off-road").getByRole("link", { name: "Back to the road" }).click();
  await expect(page.locator("h1")).toHaveText("There's room in the car.");
  expect(problems).toEqual([]);
  await nothingKept(page);
});

test("a wrong address says so, sets out every way on, and lights its own name in the top bar", async ({ page }, info) => {
  const left: string[] = [];
  page.on("pageerror", (e) => left.push(`page: ${e.message}`));
  page.on("request", (r) => {
    if (!r.url().startsWith(RIDE) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) left.push(`left the site: ${r.url()}`);
  });
  const answer = await page.goto("/no-such-place/");
  expect(answer?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveText("You have wandered off the road.");
  await expect(page.locator(".off-road")).toContainText("Nothing is at this address.");
  await expect(page.locator(".off-road")).toContainText("You are never lost here.");
  await expect(page.locator(".off-road .onward li")).toHaveCount(4);
  await expect(page.locator(".off-road").getByRole("link", { name: "The Room" })).toHaveAttribute("href", /\/room\/$/);
  if (info.project.name === "desktop") {
    /* No page of the bar has this address, yet the bar still says where the reader is. */
    await expect(page.locator('.top-link[aria-current="page"]')).toHaveCount(0);
    const lit = await page.evaluate(() => getComputedStyle(document.querySelector('.top-link[href$="/off-the-road/"]')!, "::after").transform);
    expect(lit).not.toBe("matrix(0, 0, 0, 1, 0, 0)");
  }
  await page.locator(".off-road").getByRole("link", { name: "The lookout" }).click();
  await expect(page.locator("h1")).toHaveText("The lookout");
  expect(left).toEqual([]);
});

test("a long panel has a button that jumps to its end and back to its top", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 460 });
  await page.goto("/lookout/");
  await page.locator(".top-menu, .top-how").locator("visible=true").first().click();
  const open = page.locator("dialog.panel[open]");
  await expect(open).toBeVisible();
  const jump = open.locator(".jump-button");
  await expect(jump).toHaveAttribute("aria-label", "Jump to the bottom");
  await jump.click();
  await expect(jump).toHaveAttribute("aria-label", "Back to the top");
  expect(await open.evaluate((el) => el.scrollTop)).toBeGreaterThan(40);
});

test("on the road the bar draws back to a mirror that says where the reader is", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one condition is enough");
  await page.goto("/");
  const mirror = page.locator(".mirror");
  await expect(mirror).not.toHaveAttribute("data-on", "");
  await page.evaluate(() => document.querySelector(".scene-two")!.scrollIntoView({ behavior: "instant", block: "start" }));
  await expect(mirror).toHaveAttribute("data-on", "");
  await expect(mirror).toContainText("Hour two");
  await expect(page.locator(".top-bar")).toHaveAttribute("data-riding", "");
  await mirror.click();
  await expect(page.locator('dialog[data-panel="goto"]')).toBeVisible();
});

test("the dashboard changes the sky, the lights and the sound, and keeps nothing", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  const html = page.locator("html");

  await page.locator('[data-control="sky"]').click();
  await expect(html).toHaveAttribute("data-scheme", "daybreak");
  await page.locator('[data-control="sky"]').click();
  await expect(html).toHaveAttribute("data-scheme", "night");

  /* Dipped, then full beam. The lights do not open the glovebox: it would be in the way of what they light. */
  await page.locator('[data-control="lights"]').click();
  await expect(html).toHaveAttribute("data-lights", "full");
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
  await page.goto("/lookout/");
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
  await page.locator(".preview-badge").click();
  const box = page.locator('dialog[data-panel="preview"]');
  await expect(box).toBeVisible();
  await expect(box).toContainText("A preview.");
  await expect(box).toContainText("Rhebe decides what stays.");
  await expect(box.locator("li[data-now]")).toContainText("You are here");
  await expect(box.getByRole("link", { name: "The first ride" })).toHaveAttribute("href", /earlier\/first-ride\/$/);
  await expect(box.getByRole("link", { name: "The first draft" })).toHaveAttribute("href", /earlier\/first-draft\/$/);
  await expect(box.getByRole("link", { name: "The second pass" })).toHaveAttribute("href", /earlier\/second-pass\/$/);
  await expect(box.locator("li[data-now]")).toContainText("The third pass");
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
});

test("no page scrolls sideways at 320 pixels wide", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  for (const path of ["/", "/lookout/", "/room/", "/off-the-road/"]) {
    await page.goto(path);
    await page.waitForTimeout(400);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(wide, path).toBeLessThanOrEqual(321);
    /* The strip that stays is held in place, so it could run off the edge without widening the page. Its last word must not. */
    const right = await page.evaluate(() => document.querySelector(".foot-strip .foot-link:last-child")!.getBoundingClientRect().right);
    expect(right, `${path}: the strip's last word`).toBeLessThanOrEqual(320);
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
    await expect(page.locator(".car-still")).toBeVisible({ timeout: 60_000 });
    await expect(page.locator("html")).not.toHaveAttribute("data-car", "away");
    return;
  }
  if (info.project.name === "phone") {
    /* A phone is given the scene as a computer is, at its lightest. Here it cannot keep up either, and the drawing comes back. */
    await expect(page.locator(".car-still")).toBeVisible({ timeout: 60_000 });
    await expect(page.locator("html")).not.toHaveAttribute("data-car", "away");
    return;
  }
  /* Reduced motion and a browser without 3D: the drawing is there from the start, or as soon as the page has looked. */
  await expect(page.locator(".car-still")).toBeVisible();
  if (info.project.name === "no-3d") {
    /* No scene in three.js here: the page never says it has one, and the drawing stays. */
    await page.waitForTimeout(4000);
    await expect(page.locator("html")).not.toHaveAttribute("data-scene", "3d");
    await expect(page.locator(".car-still")).toBeVisible();
  }
});

test("the road has a switch, 3D or 2D, wherever the scene can run", async ({ page }, info) => {
  const problems = watch(page);
  await page.goto("/");
  const html = page.locator("html");
  const road = page.locator('[data-control="road"]');
  if (info.project.name === "no-3d") {
    /* A browser that cannot draw the scene is not offered a switch for it. */
    await page.waitForTimeout(1500);
    await expect(road).toHaveCount(0);
    return;
  }
  await expect(road).toBeVisible();
  if (info.project.name === "reduced") {
    /* Someone who has asked their device for less movement starts on the drawing, and may still ask for the scene. */
    await expect(html).toHaveAttribute("data-view", "2d");
    await expect(road).toContainText("2D");
    await expect(page.locator(".car-still")).toBeVisible();
    return;
  }
  /* A computer and a phone are given the scene. Choosing 2D brings the drawing back at once, car and all. */
  await expect(road).toContainText("3D");
  await road.click();
  await expect(html).toHaveAttribute("data-view", "2d");
  await expect(road).toContainText("2D");
  await expect(html).not.toHaveAttribute("data-scene", "3d");
  await expect(html).not.toHaveAttribute("data-road", "3d");
  await expect(page.locator(".car-still")).toBeVisible();
  /* The same switch is on the D key. */
  await page.locator("h1").click();
  await page.keyboard.press("d");
  await expect(html).not.toHaveAttribute("data-view", "2d");
  await page.keyboard.press("d");
  await expect(html).toHaveAttribute("data-view", "2d");
  expect(problems).toEqual([]);
  await nothingKept(page);
});

test("with scripts switched off the words, the car and the way to write are all there", async ({ browser }, info) => {
  test.skip(info.project.name !== "desktop", "one condition is enough");
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${RIDE}/`);
  await expect(page.locator("h1")).toHaveText("There's room in the car.");
  await expect(page.locator(".car-still")).toBeVisible();
  await expect(page.locator(".fading").first()).toBeVisible();
  /* The way to how a ride is offered is a plain link to the lookout's page, where the words stand in the open. */
  const how = page.locator(".hero-acts").getByRole("link", { name: "How a ride is offered" });
  await expect(how).toHaveAttribute("href", /\/lookout\/#offering$/);
  await how.click();
  await expect(page.locator("h1")).toHaveText("The lookout");
  await expect(page.locator("#offering ol.steps li")).toHaveCount(4);
  await expect(page.locator("#offering ol.steps li").first()).toBeVisible();
  await expect(page.locator("#rules")).toContainText("Three hours.");
  await context.close();
});

test("a shared link shows a picture of the first screen, and the picture is in the build", async ({ page, request }) => {
  await page.goto("/");
  /* Named in full, as a link preview needs: the address the preview is served at, then the file. */
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /^https:\/\/.+\/og\/the-road\.jpg$/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  const picture = await request.get("og/the-road.jpg");
  expect(picture.status()).toBe(200);
  expect(picture.headers()["content-type"]).toContain("image/jpeg");
});
