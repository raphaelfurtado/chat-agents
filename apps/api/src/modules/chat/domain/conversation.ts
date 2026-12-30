import type { ExpertId } from "../../experts/domain/expert";

export const MAX_MESSAGE_CHARACTERS = 10_000;
export const MAX_ATTACHED_SOURCES = 5;

/**
 * `streaming` while the expert answers. `interrupted` was stopped by the person or by a restart
 * of the API; `refused` was declined by the provider.
 */
export type AnswerStatus = "streaming" | "completed" | "interrupted" | "failed" | "refused";

/** Why an answer, or the media it should bring, is missing. */
export type AnswerFailure =
  | "provider_not_configured"
  | "provider_failed"
  | "refused"
  | "media_not_configured"
  | "media_failed"
  | "media_refused";

export type MediaKind = "image" | "video";

export type Media = { id: string; kind: MediaKind; mimeType: string; altText: string };

/** A passage of a source, numbered as the expert mentions it in the text (`[1]`). */
export type Citation = {
  number: number;
  sourceId: string;
  sourceName: string;
  page: number | null;
  startSeconds: number | null;
};

export type Question = { id: string; role: "person"; text: string };

export type Answer = {
  id: string;
  role: "expert";
  expertId: ExpertId;
  status: AnswerStatus;
  text: string;
  failure: AnswerFailure | null;
  citations: Citation[];
  media: Media[];
};

export type Message = Question | Answer;

export type Conversation = {
  id: string;
  userId: string;
  /** In order. Questions and answers alternate. */
  messages: Message[];
  /** Sources attached by the person; empty means every ready source. */
  sourceIds: string[];
};
