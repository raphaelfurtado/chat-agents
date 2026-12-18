export type PasswordResetRecipient = {
  userId: string;
  email: string;
  firstName: string;
};

export type ValidPasswordResetToken = {
  id: string;
  userId: string;
  expiresAt: Date;
};

/** Persistence of password reset tokens (issued by spec 004, consumed by spec 005). */
export abstract class PasswordResetTokenRepository {
  /**
   * Finds the account by its normalized email and, atomically, deletes its unused
   * reset tokens and stores the new one. Returns `null` when no account has this email.
   */
  abstract issueForEmail(
    email: string,
    token: { tokenHash: string; expiresAt: Date },
  ): Promise<PasswordResetRecipient | null>;

  /** Returns the token with this hash only when it is unused and not expired at `now`. */
  abstract findValidByHash(tokenHash: string, now?: Date): Promise<ValidPasswordResetToken | null>;

  /** Marks an unused token as used. Returns `false` when it was already used (single use). */
  abstract markAsUsed(tokenId: string, usedAt?: Date): Promise<boolean>;
}
