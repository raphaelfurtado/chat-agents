import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { ExpertId } from "../../experts/domain/expert";
import { sourcesReference, usersReference } from "../../shared/database/table-references";
import type { AnswerFailure, AnswerStatus, Citation, MediaKind } from "../domain/conversation";

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersReference.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("conversations_user_id_idx").on(table.userId)],
);

/** Sources attached to a conversation. Deleting a source detaches it. */
export const conversationSources = pgTable(
  "conversation_sources",
  {
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sourcesReference.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.conversationId, table.sourceId] }),
    index("conversation_sources_source_id_idx").on(table.sourceId),
  ],
);

/**
 * Questions and answers, as plain text that does not depend on the model provider. The columns
 * after `text` are only used by answers.
 */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    role: text("role").$type<"person" | "expert">().notNull(),
    text: text("text").notNull().default(""),
    expertId: text("expert_id").$type<ExpertId>(),
    status: text("status").$type<AnswerStatus>(),
    failure: text("failure").$type<AnswerFailure>(),
    /** No foreign key: an old citation outlives its source, marked as removed. */
    citations: jsonb("citations").$type<Citation[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("messages_conversation_id_position_key").on(table.conversationId, table.position),
    // One answer in progress per conversation, even with simultaneous requests.
    uniqueIndex("messages_streaming_key")
      .on(table.conversationId)
      .where(sql`${table.status} = 'streaming'`),
  ],
);

/** Generated images and videos; the content is in the file storage. */
export const media = pgTable(
  "media",
  {
    id: uuid("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersReference.id, { onDelete: "cascade" }),
    messageId: uuid("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    kind: text("kind").$type<MediaKind>().notNull(),
    mimeType: text("mime_type").notNull(),
    altText: text("alt_text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("media_message_id_idx").on(table.messageId),
    index("media_user_id_idx").on(table.userId),
  ],
);
