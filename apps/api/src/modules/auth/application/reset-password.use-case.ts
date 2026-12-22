import { Inject, Injectable, Logger } from "@nestjs/common";
import { EmailService } from "../../shared/email/email.service";
import { AuthMetrics } from "../domain/auth-metrics";
import { hashToken } from "../domain/confirmation-token";
import { PasswordHasher } from "../domain/password-hasher";
import {
  type PasswordResetResult,
  PasswordResetTokenRepository,
} from "../domain/password-reset-token.repository";
import { buildPasswordChangedEmail } from "./password-changed-email";

function appUrl(path: string): string {
  const base = process.env.APP_URL;

  if (!base) {
    throw new Error("APP_URL must be set to build links in emails.");
  }

  return new URL(path, base).toString();
}

/**
 * Sets a new password from an emailed reset token. The token is used, the password changed and
 * every session revoked in one transaction; the success email is only a notification.
 */
@Injectable()
export class ResetPasswordUseCase {
  private readonly logger = new Logger(ResetPasswordUseCase.name);

  constructor(
    @Inject(PasswordResetTokenRepository)
    private readonly resetTokens: PasswordResetTokenRepository,
    @Inject(PasswordHasher) private readonly passwordHasher: PasswordHasher,
    @Inject(EmailService) private readonly emailService: EmailService,
    @Inject(AuthMetrics) private readonly metrics: AuthMetrics,
  ) {}

  /** Returns `false`, changing nothing, when the token is unknown, expired or already used. */
  async execute(input: { token: string; password: string }): Promise<boolean> {
    const now = new Date();
    const tokenHash = hashToken(input.token);

    // Cheap check first, so invalid links do not cost a bcrypt hash; the transaction re-checks.
    const valid = await this.resetTokens.findValidByHash(tokenHash, now);
    const result = valid
      ? await this.resetTokens.resetPassword({
          tokenHash,
          passwordHash: await this.passwordHasher.hash(input.password),
          now,
        })
      : null;

    if (!result) {
      this.logger.warn({ event: "auth.reset_password.invalid_token" });
      this.metrics.record({ event: "reset_password", outcome: "failure", reason: "invalid_token" });
      return false;
    }

    this.logger.log({ event: "auth.reset_password.succeeded", userId: result.userId });
    this.metrics.record({ event: "reset_password", outcome: "success" });
    this.logger.log({
      event: "auth.session.revoked",
      userId: result.userId,
      reason: "password_reset",
      count: result.revokedSessions,
    });

    await this.sendSuccessEmail(result);

    return true;
  }

  private async sendSuccessEmail(result: PasswordResetResult): Promise<void> {
    try {
      await this.emailService.send(
        buildPasswordChangedEmail({
          to: result.email,
          firstName: result.firstName,
          signInUrl: appUrl("/auth/sign-in"),
          forgotPasswordUrl: appUrl("/auth/forgot-password"),
        }),
      );
    } catch (error) {
      this.logger.error({
        event: "auth.reset_password.success_email_failed",
        userId: result.userId,
        reason: error instanceof Error ? error.message : "unknown",
      });
    }
  }
}
