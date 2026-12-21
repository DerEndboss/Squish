import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import contentSecurityPolicy from "./scripts/vite-csp.mjs";
import serviceWorker from "./scripts/vite-sw.mjs";

export default defineConfig({
  base: "./",
  plugins: [react(), contentSecurityPolicy(), serviceWorker()],
  worker: { format: "es" },
  optimizeDeps: { exclude: ["@jsquash/jpeg", "@jsquash/png", "@jsquash/oxipng", "@jsquash/webp", "@jsquash/avif", "@jsquash/resize"] },
  build: {
    chunkSizeWarningLimit: 1000,
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.js",
  },
});
