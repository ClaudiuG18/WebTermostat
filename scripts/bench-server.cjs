"use strict";

const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2",
  ".ttf": "font/ttf", ".webp": "image/webp",
};

function createBenchServer({ backendUrl, operatorToken, root }) {
  const upstream = new URL(backendUrl);
  if (!["http:", "https:"].includes(upstream.protocol) || upstream.username ||
      upstream.password || upstream.pathname !== "/" || upstream.search || upstream.hash) {
    throw new Error("THERMOSTAT_BACKEND_URL must be an HTTP(S) origin");
  }
  if (!/^[A-Za-z0-9._~-]{32,256}$/.test(operatorToken ?? "")) throw new Error("Missing or invalid operator token");
  const staticRoot = path.resolve(root);
  function json(res, status, data) {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify(data));
  }
  return http.createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      const expected = new Set(["127.0.0.1:" + req.socket.localPort, "localhost:" + req.socket.localPort]);
      if (!expected.has(req.headers.host)) return json(res, 403, {error:"Invalid host"});
      const url = new URL(req.url, "http://" + req.headers.host);
      if (url.pathname === "/api/server" && !url.search) {
        if (req.method !== "POST") return json(res, 405, {error:"Method not allowed"});
        if (req.headers.origin && req.headers.origin !== "http://" + req.headers.host) return json(res, 403, {error:"Invalid origin"});
        if (req.headers["sec-fetch-site"] === "cross-site") return json(res, 403, {error:"Cross-site request"});
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] ?? "")) return json(res, 415, {error:"JSON required"});
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 16384) { json(res, 413, {error:"Request too large"}); return; }
          chunks.push(chunk);
        }
        let body;
        try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
        catch { return json(res, 400, {error:"Invalid JSON"}); }
        if (!body || typeof body !== "object" || Array.isArray(body)) return json(res, 400, {error:"Invalid request"});
        try {
          const result = await fetch(new URL("/api/server", upstream), {
            method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
            headers: { "Content-Type": "application/json", Authorization: "Bearer " + operatorToken },
            body: JSON.stringify(body),
          });
          const payload = await result.json();
          return json(res, result.status, payload);
        } catch { return json(res, 503, {error:"Backend unavailable"}); }
      }
      const commandDetail = /^\/api\/commands\/[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/.test(url.pathname);
      if (url.pathname === "/api/history" || url.pathname === "/api/history/daily" ||
          url.pathname === "/api/commands" || commandDetail) {
        if (req.method !== "GET") return json(res, 405, {error:"Method not allowed"});
        if (req.headers.origin && req.headers.origin !== "http://" + req.headers.host) return json(res, 403, {error:"Invalid origin"});
        if (req.headers["sec-fetch-site"] === "cross-site") return json(res, 403, {error:"Cross-site request"});
        const allowed = commandDetail ? new Set() : url.pathname === "/api/commands" ?
          new Set(["deviceId","limit"]) : new Set(["deviceId","from","to"]);
        if (url.pathname === "/api/history") allowed.add("limit");
        for (const key of url.searchParams.keys()) {
          if (!allowed.has(key) || url.searchParams.getAll(key).length !== 1) return json(res, 400, {error:"Invalid query"});
        }
        try {
          const result = await fetch(new URL(url.pathname + url.search, upstream), {
            method: "GET", redirect: "error", signal: AbortSignal.timeout(8000),
            headers: { Authorization: "Bearer " + operatorToken },
          });
          return json(res, result.status, await result.json());
        } catch { return json(res, 503, {error:"Backend unavailable"}); }
      }
      if (url.pathname.startsWith("/api/")) return json(res, 404, {error:"Route not available"});
      if (!["GET", "HEAD"].includes(req.method)) return json(res, 405, {error:"Method not allowed"});
      const decoded = decodeURIComponent(url.pathname);
      if (decoded.includes("\\") || decoded.includes("\0") || decoded.split("/").some(part => part.startsWith("."))) return json(res, 404, {error:"Not found"});
      let file = path.resolve(staticRoot, "." + decoded);
      if (decoded === "/" || /^\/(?:settings|history|commands)\/[^/]+\/?$/.test(decoded)) file = path.join(staticRoot, "index.html");
      if (!file.startsWith(staticRoot + path.sep)) return json(res, 404, {error:"Not found"});
      const real = await fs.realpath(file);
      if (!real.startsWith(staticRoot + path.sep) || !(await fs.stat(real)).isFile()) return json(res, 404, {error:"Not found"});
      const content = await fs.readFile(real);
      res.writeHead(200, {
        "Content-Type": MIME[path.extname(real)] || "application/octet-stream",
        "Content-Length": content.length, "Cache-Control": "no-store",
      });
      res.end(req.method === "HEAD" ? undefined : content);
    } catch { if (!res.headersSent) json(res, 404, {error:"Not found"}); else res.end(); }
  });
}

if (require.main === module) {
  const port = Number(process.env.WEB_PORT || 8080);
  const root = path.resolve(__dirname, "..", "dist");
  fs.access(path.join(root, "index.html")).then(() => {
    const server = createBenchServer({
      backendUrl: process.env.THERMOSTAT_BACKEND_URL,
      operatorToken: process.env.API_OPERATOR_TOKEN,
      root,
    });
    server.listen(port, "127.0.0.1", () => console.log("Bench web: http://127.0.0.1:" + port));
  }).catch(error => { console.error("Bench startup failed:", error.message); process.exitCode = 1; });
}
module.exports = { createBenchServer };


