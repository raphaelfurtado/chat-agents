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
import { StopAnswerUseCase } from "../application/stop-answer.use-case";

@Controller("chats")
export class StopAnswerHandler {
  constructor(@Inject(StopAnswerUseCase) private readonly stopAnswer: StopAnswerUseCase) {}

  @Post(":id/stop")
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @Param("id", UuidParamPipe) id: string,
  ): Promise<ConversationView> {
    const conversation = await this.stopAnswer.execute(user.id, id);

    if (!conversation) {
      throw new NotFoundException();
    }

    return conversation;
  }
}
