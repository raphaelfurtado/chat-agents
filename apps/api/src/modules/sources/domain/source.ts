export type FileKind = "pdf" | "text" | "markdown" | "image" | "audio" | "video";
export type SourceKind = FileKind | "url";
export type SourceStatus = "processing" | "ready" | "failed";

/** Why the processing of a source failed. */
export type SourceFailure =
  | "no_text"
  | "unreadable"
  | "refused"
  | "provider_not_configured"
  | "provider_failed"
  | "interrupted";

/** Why a file or URL is refused before becoming a source. */
export type SourceRejection =
  | "unsupported_type"
  | "content_mismatch"
  | "too_large"
  | "too_long"
  | "empty"
  | "invalid_url"
  | "blocked_address"
  | "unreachable"
  | "not_html"
  | "url_is_file";

export type Source = {
  id: string;
  userId: string;
  kind: SourceKind;
  /** File name or address, as the person gave it. */
  name: string;
  status: SourceStatus;
  failure: SourceFailure | null;
  createdAt: Date;
};

/** What a source looks like to its owner. */
export type SourceView = Omit<Source, "userId">;

export function toSourceView({ userId: _userId, ...view }: Source): SourceView {
  return view;
}

/** Where a chunk is in its source, when the format tells. */
export type ChunkPosition = { page: number | null; startSeconds: number | null };

export type SourceChunk = ChunkPosition & { text: string };

export class SourceRejectedError extends Error {
  constructor(readonly reason: SourceRejection) {
    super(`Source rejected: ${reason}`);
    this.name = "SourceRejectedError";
  }
}

/** The content cannot be turned into text, and trying again would not help. */
export class SourceExtractionError extends Error {
  constructor(readonly reason: "no_text" | "unreadable") {
    super(`Source extraction failed: ${reason}`);
    this.name = "SourceExtractionError";
  }
}
