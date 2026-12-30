import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, inArray, type SQL } from "drizzle-orm";
import { DatabaseService } from "../../shared/database/database.service";
import type { Source, SourceFailure } from "../domain/source";
import { type NewSource, SourceRepository } from "../domain/source.repository";
import { sources } from "./source.schema";

const sourceColumns = {
  id: sources.id,
  userId: sources.userId,
  kind: sources.kind,
  name: sources.name,
  status: sources.status,
  failure: sources.failure,
  createdAt: sources.createdAt,
};

@Injectable()
export class DrizzleSourceRepository extends SourceRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  async register(source: NewSource): Promise<{ source: Source; created: boolean }> {
    const [created] = await this.database.db
      .insert(sources)
      .values({ ...source, status: "processing" })
      .onConflictDoNothing({ target: [sources.userId, sources.contentKey] })
      .returning(sourceColumns);

    if (created) {
      return { source: created, created: true };
    }

    const existing = await this.findByContentKey(source.userId, source.contentKey);

    if (!existing) {
      throw new Error("The existing source was deleted while it was being added again.");
    }

    return { source: existing, created: false };
  }

  async findByContentKey(userId: string, contentKey: string): Promise<Source | null> {
    const [source] = await this.select(
      and(eq(sources.userId, userId), eq(sources.contentKey, contentKey)),
    );
    return source ?? null;
  }

  list(userId: string): Promise<Source[]> {
    return this.select(eq(sources.userId, userId));
  }

  async findMany(userId: string, ids: string[]): Promise<Source[]> {
    return ids.length === 0
      ? []
      : this.select(and(eq(sources.userId, userId), inArray(sources.id, ids)));
  }

  listReady(userId: string): Promise<Source[]> {
    return this.select(and(eq(sources.userId, userId), eq(sources.status, "ready")));
  }

  async restart(userId: string, id: string): Promise<Source | null> {
    const [source] = await this.database.db
      .update(sources)
      .set({ status: "processing", failure: null })
      .where(and(eq(sources.userId, userId), eq(sources.id, id), eq(sources.status, "failed")))
      .returning(sourceColumns);

    return source ?? null;
  }

  async markReady(id: string): Promise<void> {
    await this.database.db
      .update(sources)
      .set({ status: "ready", failure: null })
      .where(and(eq(sources.id, id), eq(sources.status, "processing")));
  }

  async markFailed(id: string, failure: SourceFailure): Promise<void> {
    await this.database.db
      .update(sources)
      .set({ status: "failed", failure })
      .where(and(eq(sources.id, id), eq(sources.status, "processing")));
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.database.db
      .delete(sources)
      .where(and(eq(sources.userId, userId), eq(sources.id, id)));
  }

  failInterrupted(): Promise<Source[]> {
    return this.database.db
      .update(sources)
      .set({ status: "failed", failure: "interrupted" })
      .where(eq(sources.status, "processing"))
      .returning(sourceColumns);
  }

  private select(where: SQL | undefined): Promise<Source[]> {
    return this.database.db
      .select(sourceColumns)
      .from(sources)
      .where(where)
      .orderBy(desc(sources.createdAt), desc(sources.id));
  }
}
