import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq } from "drizzle-orm";
import { DatabaseService } from "../../shared/database/database.service";
import type { Database } from "../../shared/database/database.types";
import type { Conversation, Media, Message } from "../domain/conversation";
import {
  type AnswerResult,
  ConversationRepository,
  type NewQuestion,
  type OwnedMedia,
  type TurnResult,
} from "../domain/conversation.repository";
import { conversations, conversationSources, media, messages } from "./chat.schema";

type Executor = Pick<Database, "select" | "insert" | "update" | "delete">;
type MessageRow = typeof messages.$inferSelect;

const mediaColumns = {
  id: media.id,
  kind: media.kind,
  mimeType: media.mimeType,
  altText: media.altText,
};

function toMessage(row: MessageRow, rowMedia: Media[]): Message {
  if (row.role === "person") {
    return { id: row.id, role: "person", text: row.text };
  }
  if (!row.expertId || !row.status) {
    throw new Error("An answer must have an expert and a status.");
  }

  return {
    id: row.id,
    role: "expert",
    expertId: row.expertId,
    status: row.status,
    text: row.text,
    failure: row.failure,
    citations: row.citations,
    media: rowMedia,
  };
}

@Injectable()
export class DrizzleConversationRepository extends ConversationRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  start(userId: string, question: NewQuestion): Promise<Conversation> {
    return this.database.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(conversations)
        .values({ userId })
        .returning({ id: conversations.id });

      if (!created) {
        throw new Error("Failed to create the conversation.");
      }

      await this.addTurn(tx, created.id, 0, question);
      return this.load(tx, userId, created.id);
    });
  }

  ask(userId: string, id: string, question: NewQuestion): Promise<TurnResult> {
    return this.database.db.transaction(async (tx) => {
      if (!(await this.lock(tx, userId, id))) return "not_found";

      const last = await this.lastMessage(tx, id);
      if (last?.status === "streaming") return "busy";

      await this.addTurn(tx, id, (last?.position ?? -1) + 1, question);
      return this.load(tx, userId, id);
    });
  }

  retry(userId: string, id: string): Promise<TurnResult | "nothing_to_retry"> {
    return this.database.db.transaction(async (tx) => {
      if (!(await this.lock(tx, userId, id))) return "not_found";

      const last = await this.lastMessage(tx, id);
      if (last?.status === "streaming") return "busy";
      // A completed answer can still have failed to bring the media.
      if (!last || (last.status === "completed" && !last.failure)) return "nothing_to_retry";

      await tx.delete(media).where(eq(media.messageId, last.id));
      await tx
        .update(messages)
        .set({ status: "streaming", text: "", failure: null, citations: [] })
        .where(eq(messages.id, last.id));
      return this.load(tx, userId, id);
    });
  }

  async find(userId: string, id: string): Promise<Conversation | null> {
    const [owned] = await this.database.db
      .select({ id: conversations.id })
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, userId)));

    return owned ? this.load(this.database.db, userId, id) : null;
  }

  async finishAnswer(answerId: string, result: AnswerResult): Promise<void> {
    await this.database.db
      .update(messages)
      // PostgreSQL text cannot hold NUL.
      .set({ ...result, text: result.text.replaceAll("\u0000", "") })
      .where(eq(messages.id, answerId));
  }

  async addMedia(answerId: string, { userId, ...values }: OwnedMedia): Promise<void> {
    await this.database.db.insert(media).values({ ...values, userId, messageId: answerId });
  }

  async findMedia(userId: string, id: string): Promise<Media | null> {
    const [found] = await this.database.db
      .select(mediaColumns)
      .from(media)
      .where(and(eq(media.id, id), eq(media.userId, userId)));

    return found ?? null;
  }

  async interruptUnfinished(): Promise<number> {
    const interrupted = await this.database.db
      .update(messages)
      .set({ status: "interrupted" })
      .where(eq(messages.status, "streaming"))
      .returning({ id: messages.id });

    return interrupted.length;
  }

  /** Serializes the turns of a conversation. Returns `false` when it is not of the person. */
  private async lock(tx: Executor, userId: string, id: string): Promise<boolean> {
    const rows = await tx
      .select({ id: conversations.id })
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
      .for("update");

    return rows.length > 0;
  }

  private async lastMessage(tx: Executor, conversationId: string): Promise<MessageRow | undefined> {
    const [last] = await tx
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.position))
      .limit(1);

    return last;
  }

  private async addTurn(
    tx: Executor,
    conversationId: string,
    position: number,
    { expertId, text, sourceIds }: NewQuestion,
  ): Promise<void> {
    await tx.insert(messages).values([
      { conversationId, position, role: "person", text: text.replaceAll("\u0000", "") },
      { conversationId, position: position + 1, role: "expert", expertId, status: "streaming" },
    ]);
    await tx
      .delete(conversationSources)
      .where(eq(conversationSources.conversationId, conversationId));

    if (sourceIds.length > 0) {
      await tx
        .insert(conversationSources)
        .values(
          sourceIds.map((sourceId, index) => ({ conversationId, sourceId, position: index })),
        );
    }
  }

  private async load(db: Executor, userId: string, id: string): Promise<Conversation> {
    const rows = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.position));
    const mediaRows = await db
      .select({ ...mediaColumns, messageId: media.messageId })
      .from(media)
      .innerJoin(messages, eq(messages.id, media.messageId))
      .where(eq(messages.conversationId, id))
      .orderBy(asc(media.createdAt));
    const attached = await db
      .select({ sourceId: conversationSources.sourceId })
      .from(conversationSources)
      .where(eq(conversationSources.conversationId, id))
      .orderBy(asc(conversationSources.position));

    return {
      id,
      userId,
      sourceIds: attached.map(({ sourceId }) => sourceId),
      messages: rows.map((row) =>
        toMessage(
          row,
          mediaRows
            .filter(({ messageId }) => messageId === row.id)
            .map(({ messageId: _messageId, ...item }) => item),
        ),
      ),
    };
  }
}
