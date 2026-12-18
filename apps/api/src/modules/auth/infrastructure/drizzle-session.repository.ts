import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, isNull } from "drizzle-orm";
import { DatabaseService } from "../../shared/database/database.service";
import type { Database } from "../../shared/database/database.types";
import {
  type AuthenticatedSession,
  type NewSession,
  SessionRepository,
} from "../domain/session.repository";
import { users } from "./auth.schema";
import { sessions } from "./session.schema";

export const publicUserColumns = {
  id: users.id,
  firstName: users.firstName,
  lastName: users.lastName,
  email: users.email,
};

/** Inserts a session with the given executor, so it can join a caller's transaction. */
export async function insertSession(
  executor: Pick<Database, "insert">,
  session: NewSession,
): Promise<string> {
  const [created] = await executor.insert(sessions).values(session).returning({ id: sessions.id });

  if (!created) {
    throw new Error("Failed to create the session.");
  }

  return created.id;
}

@Injectable()
export class DrizzleSessionRepository extends SessionRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  async findActive(tokenHash: string, now: Date): Promise<AuthenticatedSession | null> {
    const [row] = await this.database.db
      .select({ sessionId: sessions.id, user: publicUserColumns })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          gt(sessions.expiresAt, now),
          isNull(sessions.revokedAt),
        ),
      )
      .limit(1);

    return row ?? null;
  }
}
