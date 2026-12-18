import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const rootDir = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig(({ mode }) => {
  // Reads API_URL from the monorepo root .env; it is used only here, never exposed to the bundle.
  const apiUrl = loadEnv(mode, rootDir, "").API_URL || "http://localhost:3000";
  const proxy = { "/api": { target: apiUrl, changeOrigin: true } };
  // APP_PORT lets parallel runs (e.g. E2E in separate worktrees) use their own port.
  const port = Number(process.env.APP_PORT) || 5173;

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      port,
      strictPort: true,
      proxy,
    },
    preview: {
      port,
      strictPort: true,
      proxy,
    },
  };
});
