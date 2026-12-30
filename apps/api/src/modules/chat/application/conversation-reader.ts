import { Inject, Injectable } from "@nestjs/common";
import { SourceRepository } from "../../sources/domain/source.repository";
import type { Answer, Citation, Conversation, Question } from "../domain/conversation";

export type CitationView = Citation & {
  /** The source was deleted after the answer. */
  removed: boolean;
};
export type AnswerView = Omit<Answer, "citations"> & { citations: CitationView[] };
export type ConversationView = {
  id: string;
  messages: (Question | AnswerView)[];
  sourceIds: string[];
};

/** Prepares conversations for their owner, checking which cited sources still exist. */
@Injectable()
export class ConversationReader {
  constructor(@Inject(SourceRepository) private readonly sources: SourceRepository) {}

  async view({ id, userId, messages, sourceIds }: Conversation): Promise<ConversationView> {
    const answers = messages.filter((message) => message.role === "expert");
    const existing = await this.existingSources(userId, answers);

    return {
      id,
      sourceIds,
      messages: messages.map((message) =>
        message.role === "expert" ? withRemoved(message, existing) : message,
      ),
    };
  }

  async viewAnswer(userId: string, answer: Answer): Promise<AnswerView> {
    return withRemoved(answer, await this.existingSources(userId, [answer]));
  }

  private async existingSources(userId: string, answers: Answer[]): Promise<Set<string>> {
    const cited = answers.flatMap(({ citations }) => citations.map(({ sourceId }) => sourceId));
    const found = await this.sources.findMany(userId, [...new Set(cited)]);

    return new Set(found.map((source) => source.id));
  }
}

function withRemoved(answer: Answer, existing: Set<string>): AnswerView {
  return {
    ...answer,
    citations: answer.citations.map((citation) => ({
      ...citation,
      removed: !existing.has(citation.sourceId),
    })),
  };
}
