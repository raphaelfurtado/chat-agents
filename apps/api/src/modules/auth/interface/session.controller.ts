import { Controller, Get, UseGuards } from "@nestjs/common";
import type { PublicUser } from "../domain/public-user";
import type { AuthenticatedSession } from "../domain/session.repository";
import { CurrentSession } from "./current-session.decorator";
import { SessionGuard } from "./session.guard";

@Controller("auth")
export class SessionController {
  @Get("session")
  @UseGuards(SessionGuard)
  getSession(@CurrentSession() session: AuthenticatedSession): PublicUser {
    return session.user;
  }
}
