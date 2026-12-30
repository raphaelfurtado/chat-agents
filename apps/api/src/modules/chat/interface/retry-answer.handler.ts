import {
  Controller,
  HttpCode,
  HttpStatus,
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
import type { ConversationView } from "../application/conversation-reader";
import { RetryAnswerUseCase } from "../application/retry-answer.use-case";
import { rejectTurn } from "./chat-conflict";

@Controller("chats")
export class RetryAnswerHandler {
  constructor(@Inject(RetryAnswerUseCase) private readonly retryAnswer: RetryAnswerUseCase) {}

  @Post(":id/retry")
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @Param("id", UuidParamPipe) id: string,
  ): Promise<ConversationView> {
    const result = await this.retryAnswer.execute(user.id, id);

    if (result === "not_found") {
      throw new NotFoundException();
    }

    return typeof result === "string" ? rejectTurn(result) : result;
  }
}
