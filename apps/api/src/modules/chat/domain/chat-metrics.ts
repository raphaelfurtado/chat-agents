import type { ExpertId } from "../../experts/domain/expert";
import type { AnswerFailure, AnswerStatus, MediaKind } from "./conversation";

/** Closed lists only, to keep a small and fixed cardinality. Never text or ids. */
export type AnswerRecord = {
  expert: ExpertId;
  status: Exclude<AnswerStatus, "streaming">;
  failure: AnswerFailure | null;
  durationSeconds: number;
  /** `null` when no text arrived. */
  firstTextSeconds: number | null;
};

export abstract class ChatMetrics {
  abstract recordAnswer(record: AnswerRecord): void;
  abstract recordMedia(kind: MediaKind): void;
}
