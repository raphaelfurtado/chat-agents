import { Controller, HttpCode, HttpStatus, Inject, Post, Res, UseGuards } from "@nestjs/common";
import type { ServerResponse } from "node:http";
import { SignOutUseCase } from "../application/sign-out.use-case";
import type { AuthenticatedSession } from "../domain/session.repository";
import { CurrentSession } from "./current-session.decorator";
import { clearSessionCookie } from "./session-cookie";
import { SessionGuard } from "./session.guard";

@Controller("auth")
export class SignOutHandler {
  constructor(@Inject(SignOutUseCase) private readonly signOut: SignOutUseCase) {}

  @Post("sign-out")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    await this.signOut.execute(session);
    response.setHeader("Set-Cookie", clearSessionCookie());
  }
}
