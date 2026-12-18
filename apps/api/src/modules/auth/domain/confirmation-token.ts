import { createHash, randomBytes } from "node:crypto";

export const CONFIRMATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export type ConfirmationToken = {
  /** Sent to the person by email; never persisted. */
  token: string;
  /** SHA-256 of the token; the only form that is stored. */
  tokenHash: string;
  expiresAt: Date;
};

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function issueConfirmationToken(now: Date = new Date()): ConfirmationToken {
  const token = randomBytes(32).toString("base64url");

  return {
    token,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + CONFIRMATION_TOKEN_TTL_MS),
  };
}
