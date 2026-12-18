import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from "@nestjs/common";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe";
import { RequestPasswordResetUseCase } from "../application/request-password-reset.use-case";
import { type ForgotPasswordRequest, forgotPasswordRequestSchema } from "./forgot-password.request";

/** Same body for registered and unknown emails, so the response never reveals accounts. */
export const FORGOT_PASSWORD_ACCEPTED_MESSAGE =
  "If an account exists for this email, you will receive a password reset link shortly.";

@Controller("auth")
export class PasswordResetController {
  constructor(
    @Inject(RequestPasswordResetUseCase)
    private readonly requestPasswordReset: RequestPasswordResetUseCase,
  ) {}

  @Post("forgot-password")
  @HttpCode(HttpStatus.ACCEPTED)
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordRequestSchema)) body: ForgotPasswordRequest,
  ): Promise<{ message: string }> {
    await this.requestPasswordReset.execute(body.email);

    return { message: FORGOT_PASSWORD_ACCEPTED_MESSAGE };
  }
}
