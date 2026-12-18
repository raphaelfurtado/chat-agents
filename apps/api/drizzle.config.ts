import { defineConfig } from "drizzle-kit";

// Migrations are generated into the Supabase CLI folder and applied with `bun run db:migrate`.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/modules/*/infrastructure/*.schema.ts",
  out: "../../supabase/migrations",
  migrations: { prefix: "supabase" },
});
