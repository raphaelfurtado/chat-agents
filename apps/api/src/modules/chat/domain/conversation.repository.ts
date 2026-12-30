import type { ExpertId } from "../../experts/domain/expert";
import type { Answer, Conversation, Media } from "./conversation";

export type NewQuestion = { expertId: ExpertId; text: string; sourceIds: string[] };

/** `busy`: the expert is still answering in this conversation. */
export type TurnResult = Conversation | "not_found" | "busy";

export type AnswerResult = Pick<Answer, "status" | "text" | "failure" | "citations">;

export type OwnedMedia = Media & { userId: string };

/**
 * Stores conversations. Every method that returns a `Conversation` after a new turn leaves its
 * last message as a `streaming` answer, waiting for `finishAnswer`.
 */
export abstract class ConversationRepository {
  abstract start(userId: string, question: NewQuestion): Promise<Conversation>;

  /** Adds a question and replaces the attached sources. */
  abstract ask(userId: string, id: string, question: NewQuestion): Promise<TurnResult>;

  /** Clears the last answer to generate it again, unless it was completed. */
  abstract retry(userId: string, id: string): Promise<TurnResult | "nothing_to_retry">;

  abstract find(userId: string, id: string): Promise<Conversation | null>;

  abstract finishAnswer(answerId: string, result: AnswerResult): Promise<void>;

  abstract addMedia(answerId: string, media: OwnedMedia): Promise<void>;
  abstract findMedia(userId: string, id: string): Promise<Media | null>;

  /** Marks as interrupted the answers a previous run of the API did not finish. */
  abstract interruptUnfinished(): Promise<number>;
}
