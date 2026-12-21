import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const apiTarget = process.env.VITE_API_TARGET || "http://127.0.0.1:8000";
const devPort = Number(process.env.VITE_DEV_PORT || 5173);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replace(/\\/g, "/");
          if (!normalizedId.includes("/node_modules/")) {
            return undefined;
          }

          if (
            normalizedId.includes("/node_modules/react/") ||
            normalizedId.includes("/node_modules/react-dom/") ||
            normalizedId.includes("/node_modules/react-router/") ||
            normalizedId.includes("/node_modules/react-router-dom/") ||
            normalizedId.includes("/node_modules/scheduler/") ||
            normalizedId.includes("/node_modules/clsx/")
          ) {
            return "vendor-react";
          }

          if (
            normalizedId.includes("/node_modules/@tanstack/react-query/") ||
            normalizedId.includes("/node_modules/@tanstack/query-core/")
          ) {
            return "vendor-query";
          }

          if (normalizedId.includes("/node_modules/lucide-react/")) {
            return "vendor-icons";
          }

          if (
            normalizedId.includes("/node_modules/recharts/") ||
            normalizedId.includes("/node_modules/d3-") ||
            normalizedId.includes("/node_modules/victory-vendor/") ||
            normalizedId.includes("/node_modules/decimal.js-light/") ||
            normalizedId.includes("/node_modules/lodash/") ||
            normalizedId.includes("/node_modules/eventemitter3/") ||
            normalizedId.includes("/node_modules/react-smooth/") ||
            normalizedId.includes("/node_modules/internmap/") ||
            normalizedId.includes("/node_modules/delaunator/") ||
            normalizedId.includes("/node_modules/robust-predicates/")
          ) {
            return "vendor-charts";
          }

          return undefined;
        },
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: devPort,
    proxy: {
      "/api": {
        target: apiTarget,
        changeOrigin: true,
      },
      "/health": {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
});
