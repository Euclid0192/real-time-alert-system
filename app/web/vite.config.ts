import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev server proxies API + SSE calls to the backend so the frontend can use
// same-origin relative URLs (/api/...). The alert stream is SSE, so buffering
// must stay off — Vite's proxy streams it through unbuffered by default.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:4001",
        changeOrigin: true,
      },
    },
    // Allow importing the shared types from outside the web workspace.
    fs: { allow: [".."] },
  },
});
