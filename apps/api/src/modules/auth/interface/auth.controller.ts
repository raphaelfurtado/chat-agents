import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from "@nestjs/common";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe";
import { SignUpUseCase } from "../application/sign-up.use-case";
import { type SignUpRequest, signUpRequestSchema } from "./sign-up.request";

/** Same body for new and existing emails, so the response never reveals registrations. */
export const SIGN_UP_ACCEPTED_MESSAGE =
  "If this email can be used, you will receive a confirmation link shortly.";

@Controller("auth")
export class AuthController {
  constructor(@Inject(SignUpUseCase) private readonly signUpUseCase: SignUpUseCase) {}

  @Post("sign-up")
  @HttpCode(HttpStatus.ACCEPTED)
  async signUp(
    @Body(new ZodValidationPipe(signUpRequestSchema)) body: SignUpRequest,
  ): Promise<{ message: string }> {
    await this.signUpUseCase.execute(body);

    return { message: SIGN_UP_ACCEPTED_MESSAGE };
  }
}
