#!/usr/bin/env node
/*
 * Make the picture a link to this site shows when it is shared: public/og/the-road.jpg, 1200 by 630.
 *
 * It is a still of the first screen in Night, with the drawn car arrived and its door open. The bar at the top keeps
 * only the name; the buttons and the strips at the foot are left out, because a picture of a button cannot be pressed.
 *
 * Run it after a build of the preview, from the top of the repository, whenever the first screen changes:
 *
 *   npm run build:faces
 *   node scripts/make-og.mjs
 *
 * It serves out/ on this computer for a moment (scripts/serve-out.mjs) and uses the test browser that the smoke
 * tests already use. Nothing is fetched from anywhere else.
 */
import { spawn } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { chromium } from "@playwright/test";

const PORT = 4197;
const OUT = "public/og/the-road.jpg";
const LEAVE_OUT = `
  .top-links, .top-tools, .mirror, .foot-strip, .dashboard, .road-line, .hero-acts, .skip-link, #ride { visibility: hidden !important; }
  .top-bar { background: none !important; border: 0 !important; box-shadow: none !important; }
  .hero { min-height: 558px !important; }
`;

const server = spawn("node", ["scripts/serve-out.mjs", String(PORT)], { stdio: "ignore" });
try {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, colorScheme: "dark", reducedMotion: "reduce" });
  const page = await context.newPage();
  for (let tries = 0; ; tries++) {
    try { await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "networkidle" }); break; }
    catch (error) { if (tries > 20) throw error; await new Promise((r) => setTimeout(r, 300)); }
  }
  await page.addStyleTag({ content: LEAVE_OUT });
  await page.waitForTimeout(1200);
  mkdirSync("public/og", { recursive: true });
  await page.screenshot({ path: OUT, type: "jpeg", quality: 84 });
  await browser.close();
  console.log(`ok    ${OUT} written, ${Math.round(statSync(OUT).size / 1024)} KB. Look at it before it is committed.`);
} finally {
  server.kill();
}
