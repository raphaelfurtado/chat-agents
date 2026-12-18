import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Res,
} from "@nestjs/common";
import type { ServerResponse } from "node:http";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe";
import { ConfirmAccountUseCase } from "../application/confirm-account.use-case";
import type { PublicUser } from "../domain/public-user";
import { type ConfirmAccountRequest, confirmAccountRequestSchema } from "./confirm-account.request";
import { serializeSessionCookie } from "./session-cookie";

export const INVALID_CONFIRMATION_LINK_MESSAGE =
  "This confirmation link is invalid or has expired.";

@Controller("auth")
export class ConfirmAccountController {
  constructor(
    @Inject(ConfirmAccountUseCase) private readonly confirmAccountUseCase: ConfirmAccountUseCase,
  ) {}

  @Post("confirm-account")
  @HttpCode(HttpStatus.OK)
  async confirmAccount(
    @Body(new ZodValidationPipe(confirmAccountRequestSchema)) body: ConfirmAccountRequest,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<PublicUser> {
    const result = await this.confirmAccountUseCase.execute(body.token);

    if (!result) {
      throw new BadRequestException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: INVALID_CONFIRMATION_LINK_MESSAGE,
      });
    }

    response.setHeader(
      "Set-Cookie",
      serializeSessionCookie(result.sessionToken, result.sessionExpiresAt),
    );

    return result.user;
  }
}
