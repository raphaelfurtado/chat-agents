import { Inject, Injectable, Logger } from "@nestjs/common";
import { EmailService } from "../../shared/email/email.service";
import { AuthMetrics } from "../domain/auth-metrics";
import { issuePasswordResetToken } from "../domain/password-reset-token";
import { PasswordResetTokenRepository } from "../domain/password-reset-token.repository";
import { buildPasswordResetEmail } from "./password-reset-email";

function resetUrl(token: string): string {
  const appUrl = process.env.APP_URL;

  if (!appUrl) {
    throw new Error("APP_URL must be set to build password reset links.");
  }

  const url = new URL("/auth/reset-password", appUrl);
  url.searchParams.set("token", token);

  return url.toString();
}

/**
 * Issues a password reset link without revealing whether the email is registered:
 * the caller always answers the same way, and the email is sent outside the request path.
 */
@Injectable()
export class RequestPasswordResetUseCase {
  private readonly logger = new Logger(RequestPasswordResetUseCase.name);

  constructor(
    @Inject(PasswordResetTokenRepository)
    private readonly resetTokens: PasswordResetTokenRepository,
    @Inject(EmailService) private readonly emailService: EmailService,
    @Inject(AuthMetrics) private readonly metrics: AuthMetrics,
  ) {}

  /** @param email Already trimmed and lower-cased. */
  async execute(email: string): Promise<void> {
    const reset = issuePasswordResetToken();
    const link = resetUrl(reset.token);

    const recipient = await this.resetTokens.issueForEmail(email, {
      tokenHash: reset.tokenHash,
      expiresAt: reset.expiresAt,
    });

    if (!recipient) {
      this.logger.log({ event: "auth.forgot_password.unknown_email" });
      this.metrics.record({
        event: "forgot_password",
        outcome: "failure",
        reason: "unknown_email",
      });
      return;
    }

    this.logger.log({ event: "auth.forgot_password.token_issued", userId: recipient.userId });
    this.metrics.record({ event: "forgot_password", outcome: "success" });

    const message = buildPasswordResetEmail({
      to: recipient.email,
      firstName: recipient.firstName,
      resetUrl: link,
    });

    this.emailService.send(message).catch((error: unknown) => {
      this.logger.error({
        event: "auth.forgot_password.reset_email_failed",
        userId: recipient.userId,
        reason: error instanceof Error ? error.message : "unknown",
      });
    });
  }
}
