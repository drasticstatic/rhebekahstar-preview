import { expect, test } from "@playwright/test";

/*
 * Contrast, measured: in both schemes the words must be readable against the
 * ground they sit on (DESIGN.md). Body text at least 7 to 1, second-level
 * text and notes at least 4.5 to 1, the words on the main action at least
 * 4.5 to 1. The colours are read from the page itself, so a change to the six
 * tone values in src/data/site.ts is tested the moment it is made.
 */

function luminance([r, g, b]: number[]) {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function ratio(a: number[], b: number[]) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

for (const scheme of ["night", "daybreak"] as const) {
  test(`the words can be read against their ground: ${scheme}`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "colours do not depend on the device");
    await page.goto("/");
    if (scheme === "daybreak") {
      await page.locator('[data-control="sky"]').click();
      await expect(page.locator("html")).toHaveAttribute("data-scheme", "daybreak");
    }

    /* Ask the browser what each token comes to, as plain red, green and blue. */
    const colours = await page.evaluate(() => {
      const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const rgb = (name: string) => {
        const el = document.createElement("i");
        el.style.color = `var(${name})`;
        document.body.appendChild(el);
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = getComputedStyle(el).color;
        probe.fillRect(0, 0, 1, 1);
        el.remove();
        return Array.from(probe.getImageData(0, 0, 1, 1).data.slice(0, 3));
      };
      return {
        ground: rgb("--ground"),
        surface: rgb("--surface"),
        ink: rgb("--ink"),
        soft: rgb("--ink-soft"),
        note: rgb("--ink-note"),
        accent: rgb("--accent"),
        onAccent: rgb("--on-accent"),
      };
    });

    expect(ratio(colours.ink, colours.ground), "text on the ground").toBeGreaterThanOrEqual(7);
    expect(ratio(colours.ink, colours.surface), "text on a raised surface").toBeGreaterThanOrEqual(7);
    expect(ratio(colours.soft, colours.ground), "second-level text").toBeGreaterThanOrEqual(4.5);
    expect(ratio(colours.note, colours.ground), "notes").toBeGreaterThanOrEqual(4.5);
    expect(ratio(colours.note, colours.surface), "notes on a raised surface").toBeGreaterThanOrEqual(4.5);
    expect(ratio(colours.onAccent, colours.accent), "the words on the main action").toBeGreaterThanOrEqual(4.5);
    /* The accent is also used for small marks and a chosen item, on the ground. */
    expect(ratio(colours.accent, colours.ground), "the accent as a mark on the ground").toBeGreaterThanOrEqual(4.5);

    /*
     * The strip that stays above the dashboard. Its ground lets a little of the page through, so its words are
     * measured as the page paints them, against that ground over the worst that could lie behind it: white, and black.
     */
    const strip = await page.evaluate(() => {
      const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const rgba = (colour: string) => {
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = colour;
        probe.fillRect(0, 0, 1, 1);
        return Array.from(probe.getImageData(0, 0, 1, 1).data);
      };
      const box = document.querySelector(".foot-strip")!;
      /* A word changes colour over a fifth of a second when the scheme changes. It is measured once it has arrived. */
      box.getAnimations({ subtree: true }).forEach((change) => change.finish());
      return {
        ground: rgba(getComputedStyle(box).backgroundColor),
        words: Array.from(box.querySelectorAll(".foot-link")).map((el) => rgba(getComputedStyle(el).color)),
      };
    });
    expect(strip.words.length, "the strip's words").toBeGreaterThanOrEqual(1);
    const through = 1 - strip.ground[3] / 255;
    expect(through, "how much of the page shows through the strip").toBeLessThanOrEqual(0.1);
    for (const behind of [255, 0]) {
      const ground = strip.ground.slice(0, 3).map((v) => v * (1 - through) + behind * through);
      for (const word of strip.words) {
        expect(word[3], "the strip's words are whole, not faded").toBe(255);
        expect(ratio(word.slice(0, 3), ground), `the strip's words on its ground, over ${behind ? "white" : "black"}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
}
