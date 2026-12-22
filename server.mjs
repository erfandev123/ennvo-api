// Pinora server — zero-dependency Node 18+.
// Local / AI Studio: node server.mjs (PORT env optional, default 3000)
// Vercel: exports default request handler and skips server.listen().

import http from "node:http";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleApi, serveStatic, HAS_FFMPEG } from "./lib/core.mjs";

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveStatic(fileName) {
  const local = path.join(__dirname, fileName);
  if (existsSync(local)) return local;
  return path.join(process.cwd(), fileName);
}

export default async function handler(req, res) {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;

    if (pathname.startsWith("/api/") || pathname === "/api") {
      return await handleApi(req, res);
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ error: { status: 405, message: "Method not allowed" } }));
    }

    if (pathname === "/" || pathname === "/index.html") {
      return serveStatic(req, res, resolveStatic("index.html"), "text/html; charset=utf-8", "no-cache");
    }
    if (pathname === "/hls.min.js") {
      return serveStatic(req, res, resolveStatic("hls.min.js"), "text/javascript; charset=utf-8", "public, max-age=31536000, immutable");
    }
    if (pathname === "/app.js") {
      return serveStatic(req, res, resolveStatic("app.js"), "text/javascript; charset=utf-8", "no-cache");
    }
    if (pathname === "/favicon.ico") {
      res.writeHead(204, { "Cache-Control": "public, max-age=86400" });
      return res.end();
    }
    if (pathname === "/robots.txt") {
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("User-agent: *\nAllow: /\n");
    }

    res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: { status: 404, message: "Not found" } }));
  } catch (err) {
    console.error("[pinora]", err);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: { status: 500, message: "Internal server error" } }));
    } else {
      res.end();
    }
  }
}

if (!process.env.VERCEL) {
  const server = http.createServer(handler);

  server.on("clientError", (_err, socket) => {
    try {
      socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
    } catch {
      // socket already closed
    }
  });

  server.listen(PORT, HOST, () => {
    console.log(`Ennvo Lab running: http://${HOST}:${PORT}`);
    console.log(`  Home feed : http://localhost:${PORT}/api/home?limit=28`);
    console.log(`  Search    : http://localhost:${PORT}/api/search?q=cats&limit=24&media=all`);
    console.log(`  Trending  : http://localhost:${PORT}/api/trending`);
    console.log(`  Suggest   : http://localhost:${PORT}/api/suggest?q=aesth`);
    console.log(`  ffmpeg    : ${HAS_FFMPEG ? "found (video downloads include audio)" : "not found (video downloads are silent)"}`);
  });
}
