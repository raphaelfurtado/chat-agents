import { queryOptions } from "@tanstack/react-query";
import { ApiError, getJson } from "@/lib/api-client";

/** The signed-in person, as returned by the API. */
export type SessionUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
};

export const SESSION_QUERY_KEY = ["session"] as const;

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export const sessionQuery = queryOptions({
  queryKey: SESSION_QUERY_KEY,
  queryFn: () => getJson<SessionUser>("/api/v1/auth/session"),
  staleTime: 5 * 60 * 1000,
});

/**
 * /auth/* pages that keep working with a session, because they act on an emailed token.
 * Every other /auth/* page sends a signed-in person to /app.
 */
export const SESSION_REDIRECT_EXEMPT_PATHS = ["/auth/confirm-account", "/auth/reset-password"];

export function isSessionRedirectExempt(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "");
  return SESSION_REDIRECT_EXEMPT_PATHS.includes(path);
}
