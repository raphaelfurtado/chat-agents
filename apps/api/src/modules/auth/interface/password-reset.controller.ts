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
import { RequestPasswordResetUseCase } from "../application/request-password-reset.use-case";
import { ResetPasswordUseCase } from "../application/reset-password.use-case";
import { type ForgotPasswordRequest, forgotPasswordRequestSchema } from "./forgot-password.request";
import { type ResetPasswordRequest, resetPasswordRequestSchema } from "./reset-password.request";

/** Same body for registered and unknown emails, so the response never reveals accounts. */
export const FORGOT_PASSWORD_ACCEPTED_MESSAGE =
  "If an account exists for this email, you will receive a password reset link shortly.";

export const PASSWORD_RESET_MESSAGE =
  "Your password has been changed. Sign in with your new password.";

export const INVALID_RESET_LINK_MESSAGE = "This password reset link is invalid or has expired.";

@Controller("auth")
export class PasswordResetController {
  constructor(
    @Inject(RequestPasswordResetUseCase)
    private readonly requestPasswordReset: RequestPasswordResetUseCase,
    @Inject(ResetPasswordUseCase) private readonly resetPasswordUseCase: ResetPasswordUseCase,
  ) {}

  @Post("forgot-password")
  @HttpCode(HttpStatus.ACCEPTED)
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordRequestSchema)) body: ForgotPasswordRequest,
  ): Promise<{ message: string }> {
    await this.requestPasswordReset.execute(body.email);

    return { message: FORGOT_PASSWORD_ACCEPTED_MESSAGE };
  }

  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordRequestSchema)) body: ResetPasswordRequest,
  ): Promise<{ message: string }> {
    const changed = await this.resetPasswordUseCase.execute({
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
