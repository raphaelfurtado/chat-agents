import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import type { Database } from "../src/modules/shared/database/database.types";

type Journal = { entries: { tag: string; when: number }[] };

async function appliedTimes(db: Database): Promise<Set<number>> {
  // Default control table of the Drizzle migrator, which creates it when it runs.
  const [control] = await db
    .select({ name: sql<string | null>`to_regclass('drizzle.__drizzle_migrations')::text` })
    .from(sql`(select 1) as one`);

  if (!control?.name) {
    return new Set();
  }

  const rows = await db
    .select({ when: sql<string>`created_at` })
    .from(sql`drizzle.__drizzle_migrations`);

  return new Set(rows.map((row) => Number(row.when)));
}

/**
 * Applies the pending migrations in one transaction and returns their names.
 *
 * Drizzle only compares each migration with the date of the last one applied, so an older one
 * that arrives later (from another branch) is skipped silently. This fails instead, naming every
 * SQL file of the folder that is not in the database.
 *
 * @param migrate the Drizzle migrator of the driver in use (postgres.js or PGlite).
 */
export async function applyMigrations(
  db: Database,
  migrate: (folder: string) => Promise<void>,
  folder: string,
): Promise<string[]> {
  const before = await appliedTimes(db);
  await migrate(folder);
  const after = await appliedTimes(db);

  const journal = JSON.parse(
    readFileSync(join(folder, "meta", "_journal.json"), "utf8"),
  ) as Journal;
  const applied = new Set(
    journal.entries.filter((entry) => after.has(entry.when)).map((entry) => `${entry.tag}.sql`),
  );
  const skipped = readdirSync(folder).filter((file) => file.endsWith(".sql") && !applied.has(file));

  if (skipped.length > 0) {
    throw new Error(
      `Migrações não aplicadas: ${skipped.join(", ")}. Elas são mais antigas que a última aplicada ou não estão em meta/_journal.json. Gere-as de novo sobre a main (ver .docs/DEVELOPMENT.md).`,
    );
  }

  return journal.entries
    .filter((entry) => after.has(entry.when) && !before.has(entry.when))
    .map((entry) => entry.tag);
}
