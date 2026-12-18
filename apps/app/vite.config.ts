import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const rootDir = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig(({ mode }) => {
  // Reads API_URL from the monorepo root .env; it is used only here, never exposed to the bundle.
  const apiUrl = loadEnv(mode, rootDir, "").API_URL || "http://localhost:3000";
  const proxy = { "/api": { target: apiUrl, changeOrigin: true } };

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy,
    },
    preview: {
      port: 5173,
      strictPort: true,
      proxy,
    },
  };
});
