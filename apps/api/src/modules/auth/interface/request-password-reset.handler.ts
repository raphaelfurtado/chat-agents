import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from "@nestjs/common";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe";
import { RequestPasswordResetUseCase } from "../application/request-password-reset.use-case";
import {
  type RequestPasswordResetRequest,
  requestPasswordResetRequestSchema,
} from "./request-password-reset.request";

/** Same body for registered and unknown emails, so the response never reveals accounts. */
export const FORGOT_PASSWORD_ACCEPTED_MESSAGE =
  "If an account exists for this email, you will receive a password reset link shortly.";

@Controller("auth")
export class RequestPasswordResetHandler {
  constructor(
    @Inject(RequestPasswordResetUseCase)
    private readonly requestPasswordReset: RequestPasswordResetUseCase,
  ) {}

  @Post("forgot-password")
  @HttpCode(HttpStatus.ACCEPTED)
  async handle(
    @Body(new ZodValidationPipe(requestPasswordResetRequestSchema))
    body: RequestPasswordResetRequest,
  ): Promise<{ message: string }> {
    await this.requestPasswordReset.execute(body.email);

    return { message: FORGOT_PASSWORD_ACCEPTED_MESSAGE };
  }
}
