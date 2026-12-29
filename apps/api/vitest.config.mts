import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.spec.ts", "scripts/**/*.spec.ts"],
    // Each database suite boots PGlite and applies every migration in beforeAll; under load
    // (parallel suites/worktrees) that can exceed the default 10s hook timeout.
    hookTimeout: 30_000,
  },
});
