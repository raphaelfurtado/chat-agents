import { randomBytes } from "node:crypto";
import { hashToken } from "./confirmation-token";

export const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export type PasswordResetToken = {
  /** Sent to the person by email; never persisted. */
  token: string;
  /** SHA-256 of the token; the only form that is stored. */
  tokenHash: string;
  expiresAt: Date;
};

export function issuePasswordResetToken(now: Date = new Date()): PasswordResetToken {
  const token = randomBytes(32).toString("base64url");

  return {
    token,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + PASSWORD_RESET_TOKEN_TTL_MS),
  };
}
