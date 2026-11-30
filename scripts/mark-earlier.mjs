#!/usr/bin/env node
/*
 * mark-earlier.mjs: give every page of an earlier version one line across its
 * top, saying what it is and linking back to the newest version. Used by
 * scripts/build-earlier.sh. An earlier version is otherwise left exactly as
 * it was.
 *
 *   node scripts/mark-earlier.mjs <folder> <address of the newest version>
 *
 * The line is plain HTML with its own few styles, so it needs nothing from
 * the page it is added to. Search engines are told not to list the page.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [folder, newest = "/"] = process.argv.slice(2);
if (!folder) {
  console.error("usage: node scripts/mark-earlier.mjs <folder> <address of the newest version>");
  process.exit(2);
}

const safe = newest.replace(/[^A-Za-z0-9/_.-]/g, "");
const words = "An earlier version of this place, kept as it was. ";
const go = "Go to the newest";
const lineStyle =
  "all:initial;position:fixed;z-index:2147483647;left:0;right:0;bottom:0;padding:.55rem 1rem;" +
  "background:#04050b;color:#efe9dc;border-top:1px solid #1a2136;" +
  "font:15px/1.4 Optima,Candara,'Segoe UI',system-ui,sans-serif;text-align:center";
const linkStyle = "color:#f4b96e;text-underline-offset:.2em";

/* A plain page takes the line as it is. */
const line = `<p data-earlier style="${lineStyle}">${words}<a href="${safe}" style="${linkStyle}">${go}</a></p>`;

/*
 * A page that React brings to life must reach React exactly as it was built,
 * or React reports a mismatch. There the line is added by a few lines of
 * script once the page has loaded and settled.
 */
const later =
  `<script data-earlier>addEventListener("load",function(){setTimeout(function(){` +
  `var p=document.createElement("p");p.setAttribute("data-earlier","");p.style.cssText=${JSON.stringify(lineStyle)};` +
  `p.append(${JSON.stringify(words)});var a=document.createElement("a");a.href=${JSON.stringify(safe)};` +
  `a.textContent=${JSON.stringify(go)};a.style.cssText=${JSON.stringify(linkStyle)};p.append(a);` +
  `document.body.append(p)},600)})</script>`;

function pages(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name.endsWith(".html") ? [path] : [];
  });
}

let marked = 0;
for (const path of pages(folder)) {
  let html = readFileSync(path, "utf8");
  if (html.includes("data-earlier")) continue;
  if (!/<meta[^>]+name=["']robots["']/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, `<head$1><meta name="robots" content="noindex, nofollow">`);
  }
  const add = html.includes("/_next/") ? later : line;
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${add}</body>`) : html + add;
  writeFileSync(path, html);
  marked += 1;
}
console.log(`mark-earlier: ${marked} page(s) marked in ${folder}`);
