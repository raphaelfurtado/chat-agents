import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import type { Database } from "../../src/modules/shared/database/database.types";

const MIGRATIONS_DIR = resolve(process.cwd(), "../../supabase/migrations");
const MIGRATION_FILE = /^\d{14}_.+\.sql$/;

export type TestDatabase = {
  db: Database;
  close: () => Promise<void>;
};

/**
 * In-memory Postgres (PGlite) with the same SQL migrations the Supabase CLI applies,
 * so tests exercise the real schema without Docker.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite();
  const migrations = readdirSync(MIGRATIONS_DIR)
    .filter((file) => MIGRATION_FILE.test(file))
    .toSorted();

  for (const file of migrations) {
    await client.exec(readFileSync(resolve(MIGRATIONS_DIR, file), "utf8"));
  }

  return {
    db: drizzle({ client }),
    close: () => client.close(),
  };
}
