import { Inject, Injectable } from "@nestjs/common";
import { ConversationRepository } from "../domain/conversation.repository";
import { ConversationReader, type ConversationView } from "./conversation-reader";

@Injectable()
export class GetConversationUseCase {
  constructor(
    @Inject(ConversationRepository) private readonly conversations: ConversationRepository,
    @Inject(ConversationReader) private readonly reader: ConversationReader,
  ) {}

  async execute(userId: string, conversationId: string): Promise<ConversationView | null> {
    const conversation = await this.conversations.find(userId, conversationId);

    return conversation && this.reader.view(conversation);
  }
}
