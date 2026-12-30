import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyMigrations } from "./apply-migrations";

const PROJECT_MIGRATIONS = resolve(process.cwd(), "migrations");

describe("applyMigrations", () => {
  let client: PGlite;
  let folder: string;

  beforeEach(async () => {
    client = new PGlite();
    // Booting takes seconds: do it here, under the longer hook timeout.
    await client.waitReady;
    folder = mkdtempSync(join(tmpdir(), "migrations-"));
    cpSync(PROJECT_MIGRATIONS, folder, { recursive: true });
  });

  afterEach(async () => {
    await client.close();
    rmSync(folder, { recursive: true, force: true });
  });

  function apply() {
    const db = drizzle({ client });
    return applyMigrations(db, (migrationsFolder) => migrate(db, { migrationsFolder }), folder);
  }

  async function tables(): Promise<string[]> {
    const { rows } = await client.query<{ tablename: string }>(
      "select tablename from pg_tables where schemaname = 'public' order by tablename",
    );
    return rows.map((row) => row.tablename);
  }

  /** Adds a migration the way drizzle-kit does: the SQL file plus its journal entry. */
  function addMigration(tag: string, when: number, sql: string) {
    const journalFile = join(folder, "meta", "_journal.json");
    const journal = JSON.parse(readFileSync(journalFile, "utf8"));
    journal.entries.push({
      idx: journal.entries.length,
      version: "7",
      when,
      tag,
      breakpoints: true,
    });
    writeFileSync(journalFile, JSON.stringify(journal));
    writeFileSync(join(folder, `${tag}.sql`), sql);
  }

  it("creates the schema in an empty database and does nothing the second time", async () => {
    const applied = await apply();

    expect(applied).toContain("20261218152827_create_auth_users");
    expect(await tables()).toEqual([
      "account_confirmation_tokens",
      "conversation_sources",
      "conversations",
      "media",
      "messages",
      "password_reset_tokens",
      "sessions",
      "sources",
      "users",
    ]);
    expect(await apply()).toEqual([]);
  });

  it("applies nothing when one of the pending migrations fails", async () => {
    addMigration("29990101000000_ok", 32_472_144_000_000, 'create table "extra" ("id" int);');
    addMigration("29990101000001_broken", 32_472_144_001_000, "create table oops (");

    await expect(apply()).rejects.toThrow("create table oops");
    expect(await tables()).toEqual([]);
  });

  it("fails naming a migration older than the last one applied", async () => {
    await apply();
    addMigration("20200101000000_late", 1_577_836_800_000, 'create table "late" ("id" int);');

    await expect(apply()).rejects.toThrow("20200101000000_late.sql");
    expect(await tables()).not.toContain("late");
  });

  it("fails naming an SQL file that is missing from the journal", async () => {
    writeFileSync(join(folder, "20270101000000_orphan.sql"), "select 1;");

    await expect(apply()).rejects.toThrow("20270101000000_orphan.sql");
  });
});
