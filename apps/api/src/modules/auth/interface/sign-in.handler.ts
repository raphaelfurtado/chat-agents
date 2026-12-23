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
} from "@nestjs/common";
import type { IncomingMessage, ServerResponse } from "node:http";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe";
import { SignInUseCase } from "../application/sign-in.use-case";
import type { PublicUser } from "../domain/public-user";
import { serializeSessionCookie } from "./session-cookie";
import { type SignInRequest, signInRequestSchema } from "./sign-in.request";

/** Same answer for unknown emails and wrong passwords, so it never reveals registrations. */
export const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";
export const UNCONFIRMED_ACCOUNT_MESSAGE =
  "Confirm your email address before signing in. Check your inbox for the confirmation link.";

@Controller("auth")
export class SignInHandler {
  constructor(@Inject(SignInUseCase) private readonly signIn: SignInUseCase) {}

  @Post("sign-in")
  @HttpCode(HttpStatus.OK)
  async handle(
    @Body(new ZodValidationPipe(signInRequestSchema)) body: SignInRequest,
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<PublicUser> {
    const result = await this.signIn.execute({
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
}
