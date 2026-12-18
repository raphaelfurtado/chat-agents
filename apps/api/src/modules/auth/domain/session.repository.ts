import type { PublicUser } from "./public-user";

export type NewSession = { userId: string; tokenHash: string; expiresAt: Date };

export type AuthenticatedSession = { sessionId: string; user: PublicUser };

export abstract class SessionRepository {
  /** Returns the session and its person when the token is known, not expired and not revoked. */
  abstract findActive(tokenHash: string, now: Date): Promise<AuthenticatedSession | null>;
}
