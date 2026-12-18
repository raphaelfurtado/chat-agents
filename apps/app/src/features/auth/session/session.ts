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
