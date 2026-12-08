import http from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import os from "node:os";

const PORT = Number(process.env.MOBILE_PREVIEW_PORT || 4179);
const DIST_DIR = resolve("dist");
const BASE_PREFIX = "/acharya-dhunro-pasal";
const STUDIO_HTML_PATH = resolve("scripts/mobile-preview.html");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const net of entries || []) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "127.0.0.1";
}

function serveDistFile(relPath, res) {
  const safePath = resolve(DIST_DIR, relPath.replace(/^\/+/, ""));
  const relFromDist = relative(DIST_DIR, safePath);
  if (relFromDist.startsWith("..") || isAbsolute(relFromDist)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  let target = safePath;
  if (!existsSync(target) || statSync(target).isDirectory()) {
    target = join(DIST_DIR, "index.html");
  }
  const ext = extname(target).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
  res.end(readFileSync(target));
}

if (!existsSync(join(DIST_DIR, "index.html"))) {
  console.error("dist/index.html not found. Run `npm run build` first.");
  process.exit(1);
}

const lanIp = getLanIp();
const studioAppPath = `${BASE_PREFIX}/`;
const localAppUrl = `http://localhost:${PORT}${BASE_PREFIX}/`;
const lanAppUrl = `http://${lanIp}:${PORT}${BASE_PREFIX}/`;
const studioUrl = `http://localhost:${PORT}/`;

const server = http.createServer((req, res) => {
  const rawPath = (req.url || "/").split("?")[0];
  let urlPath;
  try {
    urlPath = decodeURIComponent(rawPath);
  } catch {
    res.writeHead(400);
    res.end("Bad Request");
    return;
  }

  if (urlPath === "/" || urlPath === "/studio") {
    const rendered = readFileSync(STUDIO_HTML_PATH, "utf8")
      .replaceAll("__LOCAL_APP_URL__", studioAppPath)
      .replaceAll("__LAN_APP_URL__", lanAppUrl);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(rendered);
    return;
  }

  if (urlPath === BASE_PREFIX || urlPath.startsWith(`${BASE_PREFIX}/`)) {
    const rel = urlPath.slice(BASE_PREFIX.length) || "/index.html";
    serveDistFile(rel === "/" ? "index.html" : rel, res);
    return;
  }

  serveDistFile(urlPath, res);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`\nAcharya Dhunro Pasal — Mobile Preview Studio ready!`);
  console.log(`  Desktop Phone Simulator : ${studioUrl}`);
  console.log(`  Direct App (Localhost)  : ${localAppUrl}`);
  console.log(`  Real Phone (Same Wi-Fi) : ${lanAppUrl}\n`);
});
