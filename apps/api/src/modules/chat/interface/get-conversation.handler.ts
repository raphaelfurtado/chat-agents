import { Controller, Get, Inject, NotFoundException, Param, UseGuards } from "@nestjs/common";
import type { AuthenticatedSession } from "../../auth/domain/session.repository";
import { CurrentSession } from "../../auth/interface/current-session.decorator";
import { SessionGuard } from "../../auth/interface/session.guard";
import { UuidParamPipe } from "../../shared/http/uuid-param.pipe";
import type { ConversationView } from "../application/conversation-reader";
import { GetConversationUseCase } from "../application/get-conversation.use-case";

@Controller("chats")
export class GetConversationHandler {
  constructor(
    @Inject(GetConversationUseCase) private readonly getConversation: GetConversationUseCase,
  ) {}

  @Get(":id")
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @Param("id", UuidParamPipe) id: string,
  ): Promise<ConversationView> {
    const conversation = await this.getConversation.execute(user.id, id);

    if (!conversation) {
      throw new NotFoundException();
    }

    return conversation;
  }
}
