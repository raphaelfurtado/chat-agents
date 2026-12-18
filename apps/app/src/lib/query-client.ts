import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api-client";

const MAX_QUERY_RETRIES = 2;

/** 4xx answers (e.g. 401 without a session) are final, so only network and 5xx errors retry. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  const clientError = error instanceof ApiError && error.status >= 400 && error.status < 500;

  return !clientError && failureCount < MAX_QUERY_RETRIES;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: shouldRetryQuery } } });
}
