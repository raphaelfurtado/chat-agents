import { Controller, Get, Inject, UseGuards } from "@nestjs/common";
import { GetSessionUseCase } from "../application/get-session.use-case";
import type { PublicUser } from "../domain/public-user";
import type { AuthenticatedSession } from "../domain/session.repository";
import { CurrentSession } from "./current-session.decorator";
import { SessionGuard } from "./session.guard";

@Controller("auth")
export class GetSessionHandler {
  constructor(@Inject(GetSessionUseCase) private readonly getSession: GetSessionUseCase) {}

  @Get("session")
  @UseGuards(SessionGuard)
  handle(@CurrentSession() session: AuthenticatedSession): PublicUser {
    return this.getSession.execute(session);
  }
}
