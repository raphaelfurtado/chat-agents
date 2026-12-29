import { defineConfig } from "drizzle-kit";

// Migrations are applied with `bun run db:migrate`, from the root.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/modules/*/infrastructure/*.schema.ts",
  out: "./migrations",
  migrations: { prefix: "timestamp" },
});
