import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  UseGuards,
} from "@nestjs/common";
import type { AuthenticatedSession } from "../../auth/domain/session.repository";
import { CurrentSession } from "../../auth/interface/current-session.decorator";
import { SessionGuard } from "../../auth/interface/session.guard";
import { UuidParamPipe } from "../../shared/http/uuid-param.pipe";
import { DeleteSourceUseCase } from "../application/delete-source.use-case";

@Controller("sources")
export class DeleteSourceHandler {
  constructor(@Inject(DeleteSourceUseCase) private readonly deleteSource: DeleteSourceUseCase) {}

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @Param("id", UuidParamPipe) id: string,
  ): Promise<void> {
    if (!(await this.deleteSource.execute(user.id, id))) {
      throw new NotFoundException();
    }
  }
}
