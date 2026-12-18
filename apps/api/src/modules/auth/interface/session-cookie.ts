import { SESSION_TTL_MS } from "../domain/session-token";

export const SESSION_COOKIE_NAME = "session";

/** httpOnly, SameSite=Lax cookie for the opaque session token; Secure in production. */
export function serializeSessionCookie(token: string, expiresAt: Date): string {
  const attributes = [
    `${SESSION_COOKIE_NAME}=${token}`,
    "Path=/",
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    `Expires=${expiresAt.toUTCString()}`,
    "HttpOnly",
    "SameSite=Lax",
  ];

  if (process.env.NODE_ENV === "production") {
    attributes.push("Secure");
  }

  return attributes.join("; ");
}

/** Reads the session token from a `Cookie` request header. */
export function readSessionToken(cookieHeader: string | undefined): string | null {
  for (const pair of cookieHeader?.split(";") ?? []) {
    const separator = pair.indexOf("=");
    const name = pair.slice(0, separator).trim();

    if (separator > 0 && name === SESSION_COOKIE_NAME) {
      const value = pair.slice(separator + 1).trim();
      return value.length > 0 ? value : null;
    }
  }

  return null;
}
