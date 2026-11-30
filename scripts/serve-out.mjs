#!/usr/bin/env node
/*
 * Serve the built site from this computer, the way GitHub Pages serves it.
 *
 * Run it after a build, from the top of the repository:
 *
 *   npm run build
 *   node scripts/serve-out.mjs                  # http://127.0.0.1:4173/
 *   node scripts/serve-out.mjs 5000             # another port
 *   node scripts/serve-out.mjs --base /folder   # a site served from a folder
 *   node scripts/serve-out.mjs --dir out-holding   # a build kept in another folder
 *
 * The folder is also read from NEXT_PUBLIC_BASE_PATH, the value the build
 * itself reads. If both are given, --base wins. Build and serve with the same
 * folder, or the pages will ask for files at the wrong address.
 *
 * What it does:
 *   1. Serves the files in out/, under the folder when there is one.
 *   2. Answers an address that is a folder with the index.html inside it.
 *   3. Answers anything it cannot find with 404.html and the status 404.
 *   4. With a folder, sends a visitor from / to the folder.
 *
 * What it never does: list a folder, serve a file from outside out/, or listen
 * to any computer but this one (127.0.0.1). It uses only what comes with Node.
 * Stop it with Ctrl-C when you are done.
 */
import { createReadStream, existsSync, realpathSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";

const USAGE = "usage: node scripts/serve-out.mjs [port] [--base /folder] [--dir folder]";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
};

function stop(message) {
  console.error(message);
  console.error(USAGE);
  process.exit(2);
}

/* Read the port and the folder from the command line. */
let port = Number(process.env.PORT || 4173);
let base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
let dir = "out";
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === "-h" || arg === "--help") {
    console.log(USAGE);
    process.exit(0);
  } else if (arg === "--base") {
    if (args[i + 1] === undefined) stop("--base needs a folder after it, like --base /folder");
    base = args[i + 1];
    i += 1;
  } else if (arg.startsWith("--base=")) {
    base = arg.slice("--base=".length);
  } else if (arg === "--dir") {
    if (args[i + 1] === undefined) stop("--dir needs a folder after it, like --dir out-holding");
    dir = args[i + 1];
    i += 1;
  } else if (arg.startsWith("--dir=")) {
    dir = arg.slice("--dir=".length);
  } else if (/^\d+$/.test(arg)) {
    port = Number(arg);
  } else {
    stop(`serve-out does not know this option: ${arg}`);
  }
}
if (!Number.isInteger(port) || port < 1 || port > 65535) stop("the port must be a number from 1 to 65535");

/* "/folder", or "" for a site served at the root of its address. */
base = base.trim().replace(/^\/+|\/+$/g, "");
base = base ? `/${base}` : "";

const built = resolve(process.cwd(), dir);
if (!existsSync(built) || !statSync(built).isDirectory()) {
  console.error(`there is no ${dir}/ folder here. Run the build first: npm run build`);
  process.exit(1);
}
/* The real place of out/, so a link inside it cannot lead outside it. */
const OUT = realpathSync(built);

const isFile = (path) => existsSync(path) && statSync(path).isFile();
const isFolder = (path) => existsSync(path) && statSync(path).isDirectory();
const inside = (path) => path === OUT || path.startsWith(OUT + sep);

function plain(res, status, text) {
  res.writeHead(status, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache" });
  res.end(`${text}\n`);
}

function redirect(res, status, where) {
  res.writeHead(status, { location: where, "cache-control": "no-cache" });
  res.end();
}

function send(req, res, file, status) {
  const size = statSync(file).size;
  const headers = {
    "content-type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream",
    /* Ask again each time: a page built a minute ago must not come from the browser's memory. */
    "cache-control": "no-cache",
    "accept-ranges": "bytes",
  };
  let start = 0;
  let end = size - 1;
  /* One part of a file. Safari asks for sound this way and will not play it otherwise. */
  const range = status === 200 ? /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "") : null;
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), size - 1);
    } else {
      start = Math.max(size - Number(range[2]), 0);
    }
    if (start > end) {
      res.writeHead(416, { "content-range": `bytes */${size}` });
      res.end();
      return;
    }
    status = 206;
    headers["content-range"] = `bytes ${start}-${end}/${size}`;
  }
  headers["content-length"] = end - start + 1;
  res.writeHead(status, headers);
  if (req.method === "HEAD" || size === 0) {
    res.end();
    return;
  }
  createReadStream(file, { start, end })
    .on("error", () => res.destroy())
    .pipe(res);
}

function notFound(req, res) {
  const page = join(OUT, "404.html");
  if (isFile(page)) send(req, res, page, 404);
  else plain(res, 404, "404: nothing is at that address");
}

function answer(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { allow: "GET, HEAD" });
    res.end();
    return;
  }

  /* The address as written (asked.pathname) and as it reads once decoded (path). */
  let asked;
  let path;
  try {
    asked = new URL(req.url, "http://127.0.0.1");
    path = decodeURIComponent(asked.pathname);
  } catch {
    plain(res, 400, "400: that address cannot be read");
    return;
  }
  if (path.includes("\0")) {
    plain(res, 400, "400: that address cannot be read");
    return;
  }

  if (base) {
    if (path === "/") return redirect(res, 302, `${base}/${asked.search}`);
    if (path === base) return redirect(res, 301, `${base}/${asked.search}`);
    if (!path.startsWith(`${base}/`)) return notFound(req, res);
    path = path.slice(base.length);
  }

  /* Work out the file, and refuse anything that would leave out/. */
  let file = resolve(OUT, `.${path}`);
  if (!inside(file)) return notFound(req, res);

  if (isFolder(file) && isFile(join(file, "index.html"))) {
    /* GitHub Pages adds the closing slash, so links written from the page still work. */
    if (!path.endsWith("/")) return redirect(res, 301, `${asked.pathname.replace(/^\/+/, "/")}/${asked.search}`);
    file = join(file, "index.html");
  } else if (!isFile(file) && !path.endsWith("/") && isFile(`${file}.html`)) {
    file = `${file}.html`;
  }

  if (!isFile(file) || !inside(realpathSync(file))) return notFound(req, res);
  send(req, res, file, 200);
}

const server = createServer((req, res) => {
  try {
    answer(req, res);
  } catch {
    if (res.headersSent) res.destroy();
    else plain(res, 500, "500: the file could not be read");
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`port ${port} is already in use. Stop what is using it, or pick another: node scripts/serve-out.mjs ${port + 1}`);
  } else {
    console.error(`serve-out could not start: ${error.message}`);
  }
  process.exit(1);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`serving out/ at http://127.0.0.1:${port}${base}/`);
});
