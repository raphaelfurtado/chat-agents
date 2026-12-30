import { Inject, Injectable } from "@nestjs/common";
import { ConversationRepository } from "../domain/conversation.repository";
import { AnswerGenerator } from "./answer-generator";
import { ConversationReader, type ConversationView } from "./conversation-reader";

/** Generates the last answer again, without repeating the question. */
@Injectable()
export class RetryAnswerUseCase {
  constructor(
    @Inject(ConversationRepository) private readonly conversations: ConversationRepository,
    @Inject(AnswerGenerator) private readonly answers: AnswerGenerator,
    @Inject(ConversationReader) private readonly reader: ConversationReader,
  ) {}

  async execute(
    userId: string,
    conversationId: string,
  ): Promise<ConversationView | "not_found" | "busy" | "nothing_to_retry"> {
    const conversation = await this.conversations.retry(userId, conversationId);
    if (typeof conversation === "string") return conversation;

    this.answers.start(conversation);
    return this.reader.view(conversation);
  }
}
