import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, isNull } from "drizzle-orm";
import { DatabaseService } from "../../shared/database/database.service";
import type { Database } from "../../shared/database/database.types";
import {
  type AuthenticatedSession,
  type NewSession,
  type StartedSession,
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

type Executor = Pick<Database, "select" | "update" | "insert">;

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

/** Revokes every unrevoked session of the person; use inside the caller's transaction. */
export async function revokeActiveSessions(
  executor: Pick<Database, "update">,
  userId: string,
  now: Date,
): Promise<number> {
  const revoked = await executor
    .update(sessions)
    .set({ revokedAt: now })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .returning({ id: sessions.id });

  return revoked.length;
}

/**
 * Single-session rule: locks the person's row, revokes their active sessions and inserts the
 * new one. Must run inside a transaction so concurrent sign-ins are serialized by the lock.
 */
export async function startExclusiveSession(
  tx: Executor,
  session: NewSession,
  now: Date,
): Promise<StartedSession> {
  await tx.select({ id: users.id }).from(users).where(eq(users.id, session.userId)).for("update");
  const revokedCount = await revokeActiveSessions(tx, session.userId, now);
  const sessionId = await insertSession(tx, session);

  return { sessionId, revokedCount };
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

  start(session: NewSession, now: Date): Promise<StartedSession> {
    return this.database.db.transaction((tx) => startExclusiveSession(tx, session, now));
  }

  async revoke(sessionId: string, now: Date): Promise<boolean> {
    const revoked = await this.database.db
      .update(sessions)
      .set({ revokedAt: now })
      .where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)))
      .returning({ id: sessions.id });

    return revoked.length > 0;
  }

  revokeAllForUser(userId: string, now: Date): Promise<number> {
    return revokeActiveSessions(this.database.db, userId, now);
  }
}
