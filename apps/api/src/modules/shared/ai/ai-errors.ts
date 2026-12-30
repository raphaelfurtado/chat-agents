import type { AiProvider } from "./ai-settings";

/** The feature needs a provider whose API key is not set. */
export class ProviderNotConfiguredError extends Error {
  constructor(readonly provider: AiProvider) {
    super(`${provider} is not configured.`);
    this.name = "ProviderNotConfiguredError";
  }
}

/** The provider answered, but declined the request for safety reasons. */
export class ProviderRefusalError extends Error {
  constructor(readonly provider: AiProvider) {
    super(`${provider} declined the request.`);
    this.name = "ProviderRefusalError";
  }
}

/**
 * What can be logged about a failure: its type and HTTP status or code. Provider messages can
 * quote the prompt, so they never reach the logs.
 */
export function describeFailure(error: unknown): string {
  if (!(error instanceof Error)) {
    return "unknown";
  }

  const { status, code } = error as { status?: unknown; code?: unknown };
  const detail = [status, code].find((value) => ["string", "number"].includes(typeof value));

  return detail === undefined ? error.name : `${error.name}:${detail}`;
}
