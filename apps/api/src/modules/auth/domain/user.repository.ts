export type NewUserWithConfirmationToken = {
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
  confirmationToken: { tokenHash: string; expiresAt: Date };
};

export abstract class UserRepository {
  /**
   * Creates the user and its confirmation token atomically.
   * Returns the new user id, or `null` when the email is already registered.
   */
  abstract createWithConfirmationToken(input: NewUserWithConfirmationToken): Promise<string | null>;
}
