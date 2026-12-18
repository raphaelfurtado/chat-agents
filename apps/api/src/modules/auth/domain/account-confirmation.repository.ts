import type { AuthenticatedSession } from "./session.repository";

export type ConfirmAccountInput = {
  confirmationTokenHash: string;
  session: { tokenHash: string; expiresAt: Date };
  now: Date;
};

export abstract class AccountConfirmationRepository {
  /**
   * Atomically uses the confirmation token, confirms the account and creates a session.
   * Returns `null` (and changes nothing) when the token is unknown, expired or already used.
   */
  abstract confirmAndStartSession(input: ConfirmAccountInput): Promise<AuthenticatedSession | null>;
}
