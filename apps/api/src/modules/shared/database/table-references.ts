import { pgTable, uuid } from "drizzle-orm/pg-core";

/**
 * Stand-ins for foreign keys to tables of other slices, whose schemas are private to them. Only
 * the names matter to the generated SQL; drizzle-kit does not read this file.
 */
export const usersReference = pgTable("users", { id: uuid("id").primaryKey() });
export const sourcesReference = pgTable("sources", { id: uuid("id").primaryKey() });
