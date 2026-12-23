import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from "@nestjs/common";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe";
import { ResetPasswordUseCase } from "../application/reset-password.use-case";
import { type ResetPasswordRequest, resetPasswordRequestSchema } from "./reset-password.request";

export const PASSWORD_RESET_MESSAGE =
  "Your password has been changed. Sign in with your new password.";

export const INVALID_RESET_LINK_MESSAGE = "This password reset link is invalid or has expired.";

@Controller("auth")
export class ResetPasswordHandler {
  constructor(@Inject(ResetPasswordUseCase) private readonly resetPassword: ResetPasswordUseCase) {}

  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  async handle(
    @Body(new ZodValidationPipe(resetPasswordRequestSchema)) body: ResetPasswordRequest,
  ): Promise<{ message: string }> {
    const changed = await this.resetPassword.execute({
      token: body.token,
      password: body.password,
    });

    if (!changed) {
      throw new BadRequestException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: INVALID_RESET_LINK_MESSAGE,
      });
    }

    return { message: PASSWORD_RESET_MESSAGE };
  }
}
