import { Inject, Injectable } from "@nestjs/common";
import type { Answer } from "../domain/conversation";
import { ConversationRepository } from "../domain/conversation.repository";
import { type AnswerEvent, AnswerGenerator } from "./answer-generator";
import { type AnswerView, ConversationReader } from "./conversation-reader";

export type AnswerEventView =
  | Exclude<AnswerEvent, { answer: unknown }>
  | { type: "snapshot"; answer: AnswerView; pendingMedia: "image" | "video" | null }
  | { type: "done"; answer: AnswerView };

type Listener = (event: AnswerEventView) => void;
export type FollowAnswer = (listener: Listener) => () => void;

/** The sources of an answer in progress were just searched, so none is marked as removed. */
function viewLive(answer: Answer): AnswerView {
  return {
    ...answer,
    citations: answer.citations.map((citation) => ({ ...citation, removed: false })),
  };
}

/** Follows the last answer of a conversation, whether it is in progress or already finished. */
@Injectable()
export class FollowAnswerUseCase {
  constructor(
    @Inject(ConversationRepository) private readonly conversations: ConversationRepository,
    @Inject(AnswerGenerator) private readonly answers: AnswerGenerator,
    @Inject(ConversationReader) private readonly reader: ConversationReader,
  ) {}

  /** Returns `null` for an unknown conversation. */
  async execute(userId: string, conversationId: string): Promise<FollowAnswer | null> {
    const answer = await this.lastAnswer(userId, conversationId);
    if (!answer) return null;

    return (listener) => {
      const unfollow = this.answers.follow(conversationId, (event) =>
        listener("answer" in event ? { ...event, answer: viewLive(event.answer) } : event),
      );
      if (unfollow) return unfollow;

      let open = true;
      void this.finishedAnswer(userId, conversationId, answer).then((finished) => {
        if (open) listener({ type: "done", answer: finished });
      });
      return () => {
        open = false;
      };
    };
  }

  /** Read again: the answer can have finished after `execute` looked at it. */
  private async finishedAnswer(
    userId: string,
    conversationId: string,
    known: Answer,
  ): Promise<AnswerView> {
    try {
      const answer = (await this.lastAnswer(userId, conversationId)) ?? known;
      return await this.reader.viewAnswer(userId, answer);
    } catch {
      return viewLive(known);
    }
  }

  private async lastAnswer(userId: string, conversationId: string): Promise<Answer | undefined> {
    const conversation = await this.conversations.find(userId, conversationId);
    return conversation?.messages.findLast((message) => message.role === "expert");
  }
}
