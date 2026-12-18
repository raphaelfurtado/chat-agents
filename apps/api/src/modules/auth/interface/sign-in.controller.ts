import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import type { IncomingMessage, ServerResponse } from "node:http";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe";
import { SignInUseCase } from "../application/sign-in.use-case";
import { SignOutUseCase } from "../application/sign-out.use-case";
import type { PublicUser } from "../domain/public-user";
import type { AuthenticatedSession } from "../domain/session.repository";
import { CurrentSession } from "./current-session.decorator";
import { clearSessionCookie, serializeSessionCookie } from "./session-cookie";
import { SessionGuard } from "./session.guard";
import { type SignInRequest, signInRequestSchema } from "./sign-in.request";

/** Same answer for unknown emails and wrong passwords, so it never reveals registrations. */
export const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";
export const UNCONFIRMED_ACCOUNT_MESSAGE =
  "Confirm your email address before signing in. Check your inbox for the confirmation link.";

@Controller("auth")
export class SignInController {
  constructor(
    @Inject(SignInUseCase) private readonly signInUseCase: SignInUseCase,
    @Inject(SignOutUseCase) private readonly signOutUseCase: SignOutUseCase,
  ) {}

  @Post("sign-in")
  @HttpCode(HttpStatus.OK)
  async signIn(
    @Body(new ZodValidationPipe(signInRequestSchema)) body: SignInRequest,
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<PublicUser> {
    const result = await this.signInUseCase.execute({
      email: body.email,
      password: body.password,
      userAgent: request.headers["user-agent"],
    });

    if (result.status === "invalid_credentials") {
      throw new UnauthorizedException({
        statusCode: HttpStatus.UNAUTHORIZED,
        message: INVALID_CREDENTIALS_MESSAGE,
      });
    }

    if (result.status === "unconfirmed") {
      throw new ForbiddenException({
        statusCode: HttpStatus.FORBIDDEN,
        message: UNCONFIRMED_ACCOUNT_MESSAGE,
      });
    }

    response.setHeader(
      "Set-Cookie",
      serializeSessionCookie(result.sessionToken, result.sessionExpiresAt),
    );

    return result.user;
  }

  @Post("sign-out")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard)
  async signOut(
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    await this.signOutUseCase.execute(session);
    response.setHeader("Set-Cookie", clearSessionCookie());
  }
}
