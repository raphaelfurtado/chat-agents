import { SourceRejectedError } from "./source";

const MAX_URL_LENGTH = 2_048;

/**
 * Parses an address given by a person. `URL` already lower-cases the host and drops the default
 * port; the fragment never reaches the server, so it does not identify another content.
 *
 * @throws SourceRejectedError when it is not a plain http(s) address.
 */
export function normalizeUrl(address: string): string {
  const url = URL.parse(address.trim());

  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new SourceRejectedError("invalid_url");
  }

  url.hash = "";

  if (url.href.length > MAX_URL_LENGTH) {
    throw new SourceRejectedError("invalid_url");
  }

  return url.href;
}

export function urlContentKey(normalizedUrl: string): string {
  return `url:${normalizedUrl}`;
}

export function fileContentKey(sha256: string): string {
  return `sha256:${sha256}`;
}
