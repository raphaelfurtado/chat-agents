import type { PublicUser } from "./public-user";

export type NewSession = { userId: string; tokenHash: string; expiresAt: Date };

export type AuthenticatedSession = { sessionId: string; user: PublicUser };

export type StartedSession = { sessionId: string; revokedCount: number };

export abstract class SessionRepository {
  /** Returns the session and its person when the token is known, not expired and not revoked. */
  abstract findActive(tokenHash: string, now: Date): Promise<AuthenticatedSession | null>;

  /**
   * Starts the person's only valid session: atomically revokes every active session of
   * `session.userId` and inserts the new one.
   */
  abstract start(session: NewSession, now: Date): Promise<StartedSession>;

  /** Revokes one session (e.g. sign-out). Returns `false` when it was already revoked. */
  abstract revoke(sessionId: string, now: Date): Promise<boolean>;

  /** Revokes every active session of the person (e.g. password reset). Returns how many. */
  abstract revokeAllForUser(userId: string, now: Date): Promise<number>;
}
