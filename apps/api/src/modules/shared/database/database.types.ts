import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

/**
 * Driver-agnostic Drizzle database: postgres.js at runtime, PGlite in tests.
 */
export type Database = PgDatabase<PgQueryResultHKT>;
