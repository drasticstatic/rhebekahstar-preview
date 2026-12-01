#!/usr/bin/env node
/*
 * Check the built site for anything that must never be published.
 *
 * Run it after a build, from the top of the repository:
 *
 *   npm run build
 *   node scripts/tripwire.mjs                # checks the out/ folder
 *   node scripts/tripwire.mjs some/dir       # or another folder
 *   node scripts/tripwire.mjs --teaser       # also: the teaser shows none of the ride
 *
 * It fails if the folder holds any of these:
 *   1. A private file or folder: working notes, logs, proposals, keys,
 *      environment files.
 *   2. Anything shaped like a secret: a private key, a token.
 *   3. An emoji in a page. A few typographic marks are allowed; see MARKS.
 *   4. An email address. Nobody's address is published until its owner says
 *      so. When the owner has said so, run this with ALLOW_ADDRESS=1 and this
 *      one check is skipped.
 *   5. With --teaser only: any phrase listed in scripts/teaser-sentinels.txt.
 *      Those are words from the whole ride. The teaser must not carry them,
 *      not even hidden in a script.
 *
 * It exits with 1 if it finds something, and with 0 if the folder is clean.
 * What it finds is named by file. A secret or an address is never printed in
 * full. It uses only what comes with Node, and it never goes online.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = "usage: node scripts/tripwire.mjs [folder] [--teaser]";

/* Names that belong to the workshop, not to the site. */
const PRIVATE_PATH =
  /(^|\/)(AGENT[-]SYNC|logs|proposals|handoffs|imports|backups|setup|specs|graphify-out)(\/|$)|(^|\/)(\.env(\..*)?|.*\.pem|.*\.key|.*\.p12|id_rsa.*|id_ed25519.*|.*rate-?card.*|.*\.local\.(json|ts|js))$/i;

/* Shapes of secrets: a private key, then tokens for GitHub, AWS, Slack and API keys. */
const SECRETS = [
  /-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/,
  /\bsk-[A-Za-z0-9]{20,}\b/,
];

/*
 * Typographic marks a page may carry, written as code points so this file
 * stays plain text: copyright, registered, trade mark, the two four-pointed
 * stars, the black star and the white star, the middle dot, and the musical
 * signs from U+1D100 to U+1D1FF.
 */
const MARKS = "\\u00A9\\u00AE\\u2122\\u2726\\u2727\\u2605\\u2606\\u00B7\\u{1D100}-\\u{1D1FF}";
const EMOJI = new RegExp(`(?![${MARKS}])\\p{Extended_Pictographic}`, "gu");

/* something@something.tld */
const ADDRESS = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.([A-Za-z]{2,})/g;
/* Endings that make a file name, not an address: picture@2x.png. */
const FILE_ENDINGS = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "avif", "svg", "ico", "css", "js", "mjs", "json", "map", "txt", "html",
  "woff", "woff2",
]);
/* A licence note in a package's code may name its author. That is not this site's address. */
const LICENCE = /license|licence|copyright/i;
/* How far either side of an address to look for a licence note, on its own line. */
const NEAR = 200;

const TEXT = /\.(html|js|mjs|css|json|txt|xml|svg|map|webmanifest)$/i;

/* Read the command line. */
let folder = "";
let teaser = false;
for (const arg of process.argv.slice(2)) {
  if (arg === "-h" || arg === "--help") {
    console.log(USAGE);
    process.exit(0);
  } else if (arg === "--teaser") {
    teaser = true;
  } else if (arg.startsWith("-") || folder) {
    console.error(`tripwire does not know this option: ${arg}`);
    console.error(USAGE);
    process.exit(2);
  } else {
    folder = arg;
  }
}
const OUT = folder || "out";
const shown = `${OUT.replace(/\/+$/, "")}/`;
const allowAddress = process.env.ALLOW_ADDRESS === "1";

if (!existsSync(OUT) || !statSync(OUT).isDirectory()) {
  console.error(`FAIL  there is no ${shown} folder. Run the build first: npm run build`);
  process.exit(1);
}

/* The phrases the teaser must not carry: one per line, # starts a comment. */
const sentinelFile = join(dirname(fileURLToPath(import.meta.url)), "teaser-sentinels.txt");
let sentinels = [];
if (teaser && existsSync(sentinelFile)) {
  sentinels = readFileSync(sentinelFile, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

/* Turn the commonest HTML escapes back into the characters they stand for. */
function unescape(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, digits) => String.fromCodePoint(Number(digits)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

/* One form for comparing words: lower case, one space between words. */
const flat = (text) => text.toLowerCase().replace(/\s+/g, " ");

/* An address with its middle hidden, enough to find it and no more. */
function masked(address, ending) {
  return `${address[0]}...@...${ending}`;
}

/* Is there a licence note close to this place, on the same line? */
function inLicenceNote(text, at, length) {
  const from = Math.max(text.lastIndexOf("\n", at) + 1, at - NEAR);
  let to = text.indexOf("\n", at + length);
  if (to === -1) to = text.length;
  to = Math.min(to, at + length + NEAR);
  return LICENCE.test(text.slice(from, to));
}

const problems = [];
let files = 0;
let addresses = 0;

function read(path, rel, name) {
  files += 1;
  const isText = TEXT.test(name);
  /* Every file is searched for the teaser's phrases, so every file is opened. */
  if (!isText && sentinels.length === 0) return;
  const text = readFileSync(path, "utf8");

  if (sentinels.length > 0) {
    const plainText = flat(text);
    const readable = /\.html$/i.test(name) ? flat(unescape(text)) : plainText;
    for (const phrase of sentinels) {
      const wanted = flat(phrase);
      if (plainText.includes(wanted) || readable.includes(wanted)) {
        problems.push(`the teaser carries a phrase from the whole ride, in ${rel}: "${phrase}"`);
      }
    }
  }
  if (!isText) return;

  for (const shape of SECRETS) {
    if (shape.test(text)) problems.push(`something shaped like a secret, in ${rel}`);
  }

  if (/\.html$/i.test(name)) {
    /* The title and the meta tags are read by machines and shown by them; the page itself is what counts. */
    const body = text.replace(/<title>[\s\S]*?<\/title>/gi, "").replace(/<meta[^>]*>/gi, "");
    const found = [...new Set(body.match(EMOJI) ?? [])];
    if (found.length > 0) {
      const named = found.slice(0, 5).map((mark) => `${mark} U+${mark.codePointAt(0).toString(16).toUpperCase()}`);
      const more = found.length > 5 ? `, and ${found.length - 5} more` : "";
      problems.push(`emoji in ${rel}: ${named.join(", ")}${more}`);
    }
  }

  const seen = new Set();
  for (const match of text.matchAll(ADDRESS)) {
    const [address, ending] = match;
    const local = address.slice(0, address.indexOf("@")).toLowerCase();
    /* noreply@ is a mailbox nobody reads, so it gives nobody's address away. */
    if (local === "noreply") continue;
    if (FILE_ENDINGS.has(ending.toLowerCase())) continue;
    if (inLicenceNote(text, match.index, address.length)) continue;
    addresses += 1;
    if (allowAddress) continue;
    const hint = masked(address, ending);
    if (seen.has(hint)) continue;
    seen.add(hint);
    problems.push(`an email address in ${rel}: ${hint}`);
  }
}

function walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    const rel = relative(OUT, path);
    if (PRIVATE_PATH.test(rel)) {
      problems.push(`a private file or folder was built into the site: ${rel}`);
      continue;
    }
    if (statSync(path).isDirectory()) walk(path);
    else read(path, rel, name);
  }
}

walk(OUT);

if (teaser && sentinels.length === 0) {
  const why = existsSync(sentinelFile) ? "lists no phrases yet" : "is not there";
  console.log(`note  --teaser: scripts/teaser-sentinels.txt ${why}, so no phrase was looked for.`);
}
if (allowAddress) {
  console.log(`note  ALLOW_ADDRESS=1: email addresses were not checked (${addresses} found).`);
}

if (problems.length > 0) {
  console.error(`FAIL  tripwire: ${problems.length} thing(s) in ${shown} must not be published:`);
  for (const problem of problems) console.error(`  ${problem}`);
  if (problems.some((problem) => problem.startsWith("an email address"))) {
    console.error("      An address is published only when its owner has said so. Then run this with ALLOW_ADDRESS=1.");
  }
  process.exit(1);
}
const address = allowAddress ? "" : ", no address";
const asked = teaser && sentinels.length > 0 ? `, and none of the ${sentinels.length} teaser phrase(s)` : "";
console.log(`ok    tripwire: ${shown} is clean. ${files} files read: nothing private, no secret, no emoji${address}${asked}.`);
