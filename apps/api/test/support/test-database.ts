import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { applyMigrations } from "../../scripts/apply-migrations";
import type { Database } from "../../src/modules/shared/database/database.types";

const MIGRATIONS_DIR = resolve(process.cwd(), "migrations");

export type TestDatabase = {
  db: Database;
  close: () => Promise<void>;
};

/**
 * In-memory Postgres (PGlite) migrated by the same code as `bun run db:migrate`,
 * so tests exercise the real schema without Docker.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite();
  const db = drizzle({ client });
  await applyMigrations(
    db,
    (migrationsFolder) => migrate(db, { migrationsFolder }),
    MIGRATIONS_DIR,
  );

  return { db, close: () => client.close() };
}
