/** Error raised for non-2xx API responses, keeping the parsed body for field errors. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`Request failed with status ${status}`);
    this.name = "ApiError";
  }
}

/** Calls the versioned API on the same origin (proxied to the API by Vite in development). */
export async function postJson<TResponse>(path: string, body: unknown): Promise<TResponse> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, data);
  }

  return data as TResponse;
}

/** Extracts `{ field: [message] }` from a 400 "Validation failed" response body. */
export function fieldErrorsFrom(error: unknown): Record<string, string> | null {
  if (!(error instanceof ApiError) || error.status !== 400) {
    return null;
  }

  const errors = (error.body as { errors?: Record<string, string[] | undefined> } | null)?.errors;

  if (!errors) {
    return null;
  }

  const entries = Object.entries(errors).flatMap(([field, messages]) =>
    messages?.[0] ? [[field, messages[0]] as const] : [],
  );

  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

/** Reads JSON from the versioned API on the same origin; the session cookie goes along. */
export async function getJson<TResponse>(path: string): Promise<TResponse> {
  const response = await fetch(path, { headers: { Accept: "application/json" } });
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, data);
  }

  return data as TResponse;
}

/** Deletes a resource; the API answers without a body. */
export async function deleteResource(path: string): Promise<void> {
  const response = await fetch(path, {
    method: "DELETE",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new ApiError(response.status, await response.json().catch(() => null));
  }
}

/** Sends one file as multipart; the browser sets the content type with its boundary. */
export async function postFile<TResponse>(path: string, file: File): Promise<TResponse> {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(path, {
    method: "POST",
    headers: { Accept: "application/json" },
    body,
  });
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, data);
  }

  return data as TResponse;
}

/** The API explains the refusals a person can act on (409 and 422); the rest gets the fallback. */
export function explainError(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) {
    return fallback;
  }
  if (error.status === 401) {
    return "Your session ended. Reload the page to sign in again.";
  }

  const message = (error.body as { message?: unknown } | null)?.message;
  return [409, 422].includes(error.status) && typeof message === "string" ? message : fallback;
}
