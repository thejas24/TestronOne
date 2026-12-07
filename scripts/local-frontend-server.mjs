// Phase 1B: local-only static frontend server + /api reverse proxy.
// Serves the recovered compiled frontend (reference/frontend, read-only) and
// proxies /api/* to the local backend. Binds to 127.0.0.1 only. Not used in
// production; this script is local tooling, not part of the application.

import express from "express";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { existsSync } from "node:fs";

const here = dirname(fileURLToPath(import.meta.url));
const frontendRoot = join(here, "..", "reference", "frontend");

const HOST = "127.0.0.1";
const PORT = Number(process.env.FRONTEND_PORT ?? 5173);
const BACKEND_HOST = "127.0.0.1";
const BACKEND_PORT = Number(process.env.BACKEND_PORT ?? 3001);

if (!existsSync(join(frontendRoot, "index.html"))) {
  console.error(`Recovered frontend not found at ${frontendRoot}. Nothing to serve.`);
  process.exit(1);
}

const app = express();

// Proxy /api/* to the backend, preserving method, headers, cookies, query and body.
app.use("/api", (req, res) => {
  const proxyReq = http.request(
    {
      host: BACKEND_HOST,
      port: BACKEND_PORT,
      path: req.originalUrl,
      method: req.method,
      headers: { ...req.headers, host: `${BACKEND_HOST}:${BACKEND_PORT}` },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    },
  );

  proxyReq.on("error", (err) => {
    console.error("Proxy error:", err.message);
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "application/json" });
    }
    res.end(JSON.stringify({ error: "Backend unreachable via local proxy." }));
  });

  req.pipe(proxyReq, { end: true });
});

// Static assets from the recovered, unmodified compiled frontend.
app.use(express.static(frontendRoot, { index: false }));

// SPA fallback for React Router (anything not /api and not a static file).
app.get("*", (req, res) => {
  res.sendFile(join(frontendRoot, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`Local frontend listening on http://${HOST}:${PORT}`);
  console.log(`Proxying /api/* to http://${BACKEND_HOST}:${BACKEND_PORT}`);
});
