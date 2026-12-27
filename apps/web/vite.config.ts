import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Editable frontend (FE-0.2+). Mirrors scripts/local-frontend-server.mjs's existing
// pattern for the recovered frontend on 5173: a server-side /api proxy to the backend
// on 3001, bound to 127.0.0.1 only. Never bind 0.0.0.0 — this is a local dev tool only.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
    // Owner decision 2026-12-26: reach the app from the owner's own devices through
    // `tailscale serve` (private HTTPS on *.ts.net, forwarded to 127.0.0.1:5174). The server
    // still binds 127.0.0.1 only; this just accepts the Tailscale host name.
    allowedHosts: [".ts.net"],
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: false,
      },
    },
  },
  preview: {
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
  },
  build: {
    outDir: "dist",
    sourcemap: true,
  },
});
