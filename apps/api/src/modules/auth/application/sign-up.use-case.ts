import { Inject, Injectable, Logger } from "@nestjs/common";
import { EmailService } from "../../shared/email/email.service";
import { AuthMetrics } from "../domain/auth-metrics";
import { issueConfirmationToken } from "../domain/confirmation-token";
import { PasswordHasher } from "../domain/password-hasher";
import { UserRepository } from "../domain/user.repository";
import { buildAccountConfirmationEmail } from "./account-confirmation-email";

export type SignUpInput = {
  firstName: string;
  lastName: string;
  /** Already trimmed and lower-cased. */
  email: string;
  password: string;
};

function confirmationUrl(token: string): string {
  const appUrl = process.env.APP_URL;

  if (!appUrl) {
    throw new Error("APP_URL must be set to build account confirmation links.");
  }

  const url = new URL("/auth/confirm-account", appUrl);
  url.searchParams.set("token", token);

  return url.toString();
}

/**
 * Registers an account without revealing whether the email already exists:
 * both paths hash the password and issue a token, and the email is sent
 * outside the request path.
 */
@Injectable()
export class SignUpUseCase {
  private readonly logger = new Logger(SignUpUseCase.name);

  constructor(
    @Inject(UserRepository) private readonly users: UserRepository,
    @Inject(PasswordHasher) private readonly passwordHasher: PasswordHasher,
    @Inject(EmailService) private readonly emailService: EmailService,
    @Inject(AuthMetrics) private readonly metrics: AuthMetrics,
  ) {}

  async execute(input: SignUpInput): Promise<void> {
    const passwordHash = await this.passwordHasher.hash(input.password);
    const confirmation = issueConfirmationToken();
    const link = confirmationUrl(confirmation.token);

    const userId = await this.users.createWithConfirmationToken({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      passwordHash,
      confirmationToken: { tokenHash: confirmation.tokenHash, expiresAt: confirmation.expiresAt },
    });

    if (!userId) {
      this.logger.log({ event: "auth.sign_up.email_already_registered" });
      this.metrics.record({
        event: "sign_up",
        outcome: "failure",
        reason: "email_already_registered",
      });
      return;
    }

    this.logger.log({ event: "auth.sign_up.user_created", userId });
    this.metrics.record({ event: "sign_up", outcome: "success" });

    const message = buildAccountConfirmationEmail({
      to: input.email,
      firstName: input.firstName,
      confirmationUrl: link,
    });

    this.emailService.send(message).catch((error: unknown) => {
      this.logger.error({
        event: "auth.sign_up.confirmation_email_failed",
        userId,
        reason: error instanceof Error ? error.message : "unknown",
      });
    });
  }
}
