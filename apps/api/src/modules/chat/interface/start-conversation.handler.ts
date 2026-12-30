import { Body, Controller, Inject, Post, UseGuards } from "@nestjs/common";
import type { AuthenticatedSession } from "../../auth/domain/session.repository";
import { CurrentSession } from "../../auth/interface/current-session.decorator";
import { SessionGuard } from "../../auth/interface/session.guard";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe";
import type { ConversationView } from "../application/conversation-reader";
import { StartConversationUseCase } from "../application/start-conversation.use-case";
import { rejectTurn } from "./chat-conflict";
import { type QuestionRequest, questionRequestSchema } from "./question.request";

@Controller("chats")
export class StartConversationHandler {
  constructor(
    @Inject(StartConversationUseCase) private readonly startConversation: StartConversationUseCase,
  ) {}

  @Post()
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @Body(new ZodValidationPipe(questionRequestSchema)) question: QuestionRequest,
  ): Promise<ConversationView> {
    const result = await this.startConversation.execute(user.id, question);

    return typeof result === "string" ? rejectTurn(result) : result;
  }
}
