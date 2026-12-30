import {
  Body,
  Controller,
  Inject,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { AuthenticatedSession } from "../../auth/domain/session.repository";
import { CurrentSession } from "../../auth/interface/current-session.decorator";
import { SessionGuard } from "../../auth/interface/session.guard";
import { UuidParamPipe } from "../../shared/http/uuid-param.pipe";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe";
import type { ConversationView } from "../application/conversation-reader";
import { SendMessageUseCase } from "../application/send-message.use-case";
import { rejectTurn } from "./chat-conflict";
import { type QuestionRequest, questionRequestSchema } from "./question.request";

@Controller("chats")
export class SendMessageHandler {
  constructor(@Inject(SendMessageUseCase) private readonly sendMessage: SendMessageUseCase) {}

  @Post(":id/messages")
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @Param("id", UuidParamPipe) id: string,
    @Body(new ZodValidationPipe(questionRequestSchema)) question: QuestionRequest,
  ): Promise<ConversationView> {
    const result = await this.sendMessage.execute(user.id, id, question);

    if (result === "not_found") {
      throw new NotFoundException();
    }

    return typeof result === "string" ? rejectTurn(result) : result;
  }
}
