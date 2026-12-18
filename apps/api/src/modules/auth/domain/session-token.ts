import { randomBytes } from "node:crypto";
import { hashToken } from "./confirmation-token";

/** Sessions last 7 days from creation, without sliding renewal. */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type SessionToken = {
  /** Sent to the browser in an httpOnly cookie; never persisted. */
  token: string;
  /** SHA-256 of the token; the only form that is stored. */
  tokenHash: string;
  expiresAt: Date;
};

export function issueSessionToken(now: Date = new Date()): SessionToken {
  const token = randomBytes(32).toString("base64url");

  return {
    token,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
  };
}
