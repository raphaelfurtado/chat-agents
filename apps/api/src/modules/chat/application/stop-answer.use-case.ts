import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConversationRepository } from "../domain/conversation.repository";
import { AnswerGenerator } from "./answer-generator";
import { ConversationReader, type ConversationView } from "./conversation-reader";

/** Stops the answer in progress, keeping the text that already arrived. */
@Injectable()
export class StopAnswerUseCase {
  private readonly logger = new Logger(StopAnswerUseCase.name);

  constructor(
    @Inject(ConversationRepository) private readonly conversations: ConversationRepository,
    @Inject(AnswerGenerator) private readonly answers: AnswerGenerator,
    @Inject(ConversationReader) private readonly reader: ConversationReader,
  ) {}

  /** Returns `null` for an unknown conversation. Stopping a finished answer changes nothing. */
  async execute(userId: string, conversationId: string): Promise<ConversationView | null> {
    if (!(await this.conversations.find(userId, conversationId))) return null;

    await this.answers.stop(conversationId);
    this.logger.log({ event: "chat.answer.stop_requested", conversationId, userId });

    const conversation = await this.conversations.find(userId, conversationId);
    return conversation && this.reader.view(conversation);
  }
}
