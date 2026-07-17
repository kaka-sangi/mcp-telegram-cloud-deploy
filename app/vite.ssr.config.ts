import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// One SSR entry per HTML page under dist-ssr/<name>.js — loadRender imports
// these by page name (settings, audit, dashboard, …).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    ssr: true,
    outDir: "dist-ssr",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        settings: resolve(__dirname, "src/pages/settings.tsx"),
        audit: resolve(__dirname, "src/pages/audit.tsx"),
        login: resolve(__dirname, "src/pages/login.tsx"),
        authorize: resolve(__dirname, "src/pages/authorize.tsx"),
        "add-account": resolve(__dirname, "src/pages/add-account.tsx"),
        uploads: resolve(__dirname, "src/pages/uploads.tsx"),
        observability: resolve(__dirname, "src/pages/observability.tsx"),
        dashboard: resolve(__dirname, "src/pages/dashboard.tsx"),
      },
      output: {
        entryFileNames: "[name].js",
        format: "es",
      },
    },
  },
  ssr: {
    noExternal: true,
  },
});
