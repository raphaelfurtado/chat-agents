import { defineConfig } from "vitest/config";

/** Tests against the real Weaviate, which must be running (`bun run infra:up`). */
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/weaviate/**/*.spec.ts"],
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
});
