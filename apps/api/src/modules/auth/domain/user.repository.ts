import type { PublicUser } from "./public-user";

export type NewUserWithConfirmationToken = {
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
  confirmationToken: { tokenHash: string; expiresAt: Date };
};

/** What the sign-in needs to check a person's credentials. */
export type UserCredentials = {
  user: PublicUser;
  passwordHash: string;
  confirmedAt: Date | null;
};

export abstract class UserRepository {
  /**
   * Creates the user and its confirmation token atomically.
   * Returns the new user id, or `null` when the email is already registered.
   */
  abstract createWithConfirmationToken(input: NewUserWithConfirmationToken): Promise<string | null>;

  /** Finds the account by email (case-insensitive); `null` when it does not exist. */
  abstract findCredentialsByEmail(email: string): Promise<UserCredentials | null>;
}
