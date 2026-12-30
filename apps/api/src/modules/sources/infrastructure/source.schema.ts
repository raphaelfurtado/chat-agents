import { index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { usersReference } from "../../shared/database/table-references";
import type { SourceFailure, SourceKind, SourceStatus } from "../domain/source";

/** Content added by a person. `content_key` is what makes a repeated one be reused. */
export const sources = pgTable(
  "sources",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersReference.id, { onDelete: "cascade" }),
    kind: text("kind").$type<SourceKind>().notNull(),
    name: text("name").notNull(),
    contentKey: text("content_key").notNull(),
    status: text("status").$type<SourceStatus>().notNull(),
    failure: text("failure").$type<SourceFailure>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("sources_user_id_content_key_key").on(table.userId, table.contentKey),
    index("sources_user_id_created_at_idx").on(table.userId, table.createdAt),
  ],
);
