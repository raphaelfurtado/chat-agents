import {
  Controller,
  Inject,
  type MessageEvent,
  NotFoundException,
  Param,
  Sse,
  UseGuards,
} from "@nestjs/common";
import { Observable } from "rxjs";
import type { AuthenticatedSession } from "../../auth/domain/session.repository";
import { CurrentSession } from "../../auth/interface/current-session.decorator";
import { SessionGuard } from "../../auth/interface/session.guard";
import { UuidParamPipe } from "../../shared/http/uuid-param.pipe";
import { FollowAnswerUseCase } from "../application/follow-answer.use-case";

/** Streams the last answer as server-sent events, ending with `done`. */
@Controller("chats")
export class FollowAnswerHandler {
  constructor(@Inject(FollowAnswerUseCase) private readonly followAnswer: FollowAnswerUseCase) {}

  @Sse(":id/stream")
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @Param("id", UuidParamPipe) id: string,
  ): Promise<Observable<MessageEvent>> {
    const follow = await this.followAnswer.execute(user.id, id);

    if (!follow) {
      throw new NotFoundException();
    }

    return new Observable<MessageEvent>((subscriber) =>
      follow(({ type, ...data }) => {
        subscriber.next({ type, data });
        if (type === "done") subscriber.complete();
      }),
    );
  }
}
