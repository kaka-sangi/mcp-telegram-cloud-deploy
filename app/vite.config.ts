import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Client islands + SPA dashboard entry. Manifest keys under src/islands/* and
// src/pages/dashboard.tsx feed /app-assets via react-pages.islandScripts.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    manifest: true,
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        "language-switcher": resolve(__dirname, "src/islands/language-switcher.tsx"),
        "qr-flow": resolve(__dirname, "src/islands/qr-flow.ts"),
        uploads: resolve(__dirname, "src/islands/uploads.ts"),
        dashboard: resolve(__dirname, "src/islands/dashboard.tsx"),
      },
    },
  },
});
