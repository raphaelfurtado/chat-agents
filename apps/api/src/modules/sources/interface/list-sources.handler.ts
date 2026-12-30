import { Controller, Get, Inject, UseGuards } from "@nestjs/common";
import type { AuthenticatedSession } from "../../auth/domain/session.repository";
import { CurrentSession } from "../../auth/interface/current-session.decorator";
import { SessionGuard } from "../../auth/interface/session.guard";
import { ListSourcesUseCase } from "../application/list-sources.use-case";
import type { SourceView } from "../domain/source";

@Controller("sources")
export class ListSourcesHandler {
  constructor(@Inject(ListSourcesUseCase) private readonly listSources: ListSourcesUseCase) {}

  @Get()
  @UseGuards(SessionGuard)
  handle(@CurrentSession() { user }: AuthenticatedSession): Promise<SourceView[]> {
    return this.listSources.execute(user.id);
  }
}
