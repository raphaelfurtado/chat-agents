import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "src/**/*.spec.ts",
      "scripts/**/*.spec.ts",
      "evals/**/*.spec.ts",
      "test/**/*.spec.ts",
    ],
    exclude: ["test/weaviate/**", "**/node_modules/**"],
    // Whatever the .env of the machine has, tests never reach providers, LangSmith or a real
    // database.
    env: {
      DATABASE_URL: "",
      ANTHROPIC_API_KEY: "",
      OPENAI_API_KEY: "",
      GEMINI_API_KEY: "",
      LANGSMITH_API_KEY: "",
      LANGSMITH_TRACING: "false",
      LANGCHAIN_TRACING_V2: "false",
    },
    // Each database suite boots PGlite and applies every migration in beforeAll; under load
    // (parallel suites/worktrees) that can exceed the default 10s hook timeout.
    hookTimeout: 30_000,
    // Every worker loads PGlite and the AI libraries: one per CPU thread runs out of memory and is
    // no faster.
    maxWorkers: 4,
  },
});
