export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;

  /**
   * Checks a password against a stored hash. With `hash = null` (unknown account) it still
   * spends the same work and answers `false`, so response times do not reveal accounts.
   */
  abstract verify(password: string, hash: string | null): Promise<boolean>;
}
