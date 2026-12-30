import type { ExpertId } from "../../experts/domain/expert";
import type { AnswerFailure, Citation, MediaKind } from "./conversation";

export type Turn =
  | { role: "person"; text: string }
  | { role: "expert"; name: string; text: string };

export type ExpertRequest = {
  userId: string;
  conversationId: string;
  expertId: ExpertId;
  question: string;
  /** Earlier turns, oldest first. */
  history: Turn[];
  /** Empty searches every ready source of the person. */
  sourceIds: string[];
};

export type ExpertEvent =
  | { type: "text"; text: string }
  | { type: "citations"; citations: Citation[] }
  /** The expert asked for an image or a video, which takes a while. */
  | { type: "media_started"; kind: MediaKind }
  | { type: "media"; kind: MediaKind; mimeType: string; altText: string; data: Uint8Array }
  | {
      type: "media_failed";
      failure: Extract<AnswerFailure, `media_${string}`>;
    };

export abstract class ExpertAgent {
  /**
   * Answers a question as one of the experts. Failures of the answer itself are thrown; those of
   * the media come as an event, since the text is still useful.
   */
  abstract answer(request: ExpertRequest, signal: AbortSignal): AsyncIterable<ExpertEvent>;
}
