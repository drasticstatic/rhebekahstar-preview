#!/usr/bin/env node
/*
 * Build both faces of the site, one after the other, for the smoke tests:
 *
 *   out-holding/   the holding page (what src/data/site.ts asks for while `ready` is false)
 *   out/           the preview (the whole ride, under the ribbon)
 *
 * Between the two, the preview is built once more the way its public address
 * serves it, from a folder, and every link in that build is checked. A plain
 * <a> that forgets the folder works on this computer and breaks there, and
 * this is the only place that is caught before publishing. That build is
 * then written over by the preview the tests use, served from the root.
 *
 * Both folders are only ever written by a build and are never committed.
 * Run from the top of the repository:  npm run build:faces
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, rmSync } from "node:fs";

function build(env) {
  const run = spawnSync("npx", ["next", "build"], { stdio: "inherit", env: { ...process.env, ...env } });
  if (run.status !== 0) process.exit(run.status ?? 1);
}

/* The holding page first. NEXT_PUBLIC_PREVIEW is taken away so that nothing left in the shell can switch the ride on. */
const plain = { ...process.env };
delete plain.NEXT_PUBLIC_PREVIEW;
const first = spawnSync("npx", ["next", "build"], { stdio: "inherit", env: plain });
if (first.status !== 0) process.exit(first.status ?? 1);
if (existsSync("out-holding")) rmSync("out-holding", { recursive: true });
cpSync("out", "out-holding", { recursive: true });

/* The preview as its public address serves it: from a folder. Every link must carry the folder. */
const FOLDER = "/served-from-a-folder";
build({ NEXT_PUBLIC_PREVIEW: "1", NEXT_PUBLIC_BASE_PATH: FOLDER });
const links = spawnSync("python3", ["-I", "scripts/check-links.py", "--base", FOLDER], { stdio: "inherit" });
if (links.status !== 0) {
  console.error("\nFAIL  served from a folder, the preview has a link that does not carry the folder (see above).");
  process.exit(links.status ?? 1);
}

/* Then the preview served from the root, which stays in out/. */
build({ NEXT_PUBLIC_PREVIEW: "1", NEXT_PUBLIC_BASE_PATH: "" });
console.log("\nok    out-holding/ is the holding page; out/ is the preview. Served from a folder, its links hold too.");
