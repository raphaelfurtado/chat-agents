import { Inject, Injectable } from "@nestjs/common";
import { ConversationRepository, type NewQuestion } from "../domain/conversation.repository";
import { AnswerGenerator } from "./answer-generator";
import { ConversationReader, type ConversationView } from "./conversation-reader";
import { QuestionChecker } from "./question-checker";

/** Adds a question to a conversation and starts the answer. */
@Injectable()
export class SendMessageUseCase {
  constructor(
    @Inject(ConversationRepository) private readonly conversations: ConversationRepository,
    @Inject(QuestionChecker) private readonly checker: QuestionChecker,
    @Inject(AnswerGenerator) private readonly answers: AnswerGenerator,
    @Inject(ConversationReader) private readonly reader: ConversationReader,
  ) {}

  async execute(
    userId: string,
    conversationId: string,
    question: NewQuestion,
  ): Promise<ConversationView | "not_found" | "busy" | "sources_not_ready"> {
    if (!(await this.checker.sourcesAreReady(userId, question.sourceIds))) {
      // Another person's conversation stays unknown, whatever the attached sources.
      const owned = await this.conversations.find(userId, conversationId);
      return owned ? "sources_not_ready" : "not_found";
    }

    const conversation = await this.conversations.ask(userId, conversationId, question);
    if (typeof conversation === "string") return conversation;

    this.answers.start(conversation);
    return this.reader.view(conversation);
  }
}
