#!/usr/bin/env node
/*
 * Build both faces of the site, one after the other, for the smoke tests:
 *
 *   out-holding/   the holding page (what src/data/site.ts asks for while `ready` is false)
 *   out/           the preview (the whole ride, under the ribbon)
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

/* Then the preview, which stays in out/. */
build({ NEXT_PUBLIC_PREVIEW: "1" });
console.log("\nok    out-holding/ is the holding page; out/ is the preview.");
