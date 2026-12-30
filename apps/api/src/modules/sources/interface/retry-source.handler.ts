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
import { RetrySourceUseCase } from "../application/retry-source.use-case";
import type { SourceView } from "../domain/source";

@Controller("sources")
export class RetrySourceHandler {
  constructor(@Inject(RetrySourceUseCase) private readonly retrySource: RetrySourceUseCase) {}

  @Post(":id/retry")
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @Param("id", UuidParamPipe) id: string,
  ): Promise<SourceView> {
    const source = await this.retrySource.execute(user.id, id);

    if (!source) {
      throw new NotFoundException();
    }

    return source;
  }
}
