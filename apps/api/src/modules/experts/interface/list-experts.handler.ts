import { Controller, Get, Inject, UseGuards } from "@nestjs/common";
import { SessionGuard } from "../../auth/interface/session.guard";
import { type ExpertProfile, ListExpertsUseCase } from "../application/list-experts.use-case";

@Controller("experts")
export class ListExpertsHandler {
  constructor(@Inject(ListExpertsUseCase) private readonly listExperts: ListExpertsUseCase) {}

  @Get()
  @UseGuards(SessionGuard)
  handle(): ExpertProfile[] {
    return this.listExperts.execute();
  }
}
