import { Inject, Injectable } from "@nestjs/common";
import { ConversationRepository, type NewQuestion } from "../domain/conversation.repository";
import { AnswerGenerator } from "./answer-generator";
import { ConversationReader, type ConversationView } from "./conversation-reader";
import { QuestionChecker } from "./question-checker";

/** Creates a conversation with its first question and starts the answer. */
@Injectable()
export class StartConversationUseCase {
  constructor(
    @Inject(ConversationRepository) private readonly conversations: ConversationRepository,
    @Inject(QuestionChecker) private readonly checker: QuestionChecker,
    @Inject(AnswerGenerator) private readonly answers: AnswerGenerator,
    @Inject(ConversationReader) private readonly reader: ConversationReader,
  ) {}

  async execute(
    userId: string,
    question: NewQuestion,
  ): Promise<ConversationView | "sources_not_ready"> {
    if (!(await this.checker.sourcesAreReady(userId, question.sourceIds))) {
      return "sources_not_ready";
    }

    const conversation = await this.conversations.start(userId, question);
    this.answers.start(conversation);

    return this.reader.view(conversation);
  }
}
