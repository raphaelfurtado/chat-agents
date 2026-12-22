import { Inject, Injectable, Logger } from "@nestjs/common";
import { AccountConfirmationRepository } from "../domain/account-confirmation.repository";
import { AuthMetrics } from "../domain/auth-metrics";
import { hashToken } from "../domain/confirmation-token";
import type { PublicUser } from "../domain/public-user";
import { issueSessionToken } from "../domain/session-token";

export type ConfirmAccountResult = {
  user: PublicUser;
  /** Raw session token for the cookie; never logged nor stored. */
  sessionToken: string;
  sessionExpiresAt: Date;
};

/** Confirms the account behind an emailed token and signs the person in. */
@Injectable()
export class ConfirmAccountUseCase {
  private readonly logger = new Logger(ConfirmAccountUseCase.name);

  constructor(
    @Inject(AccountConfirmationRepository)
    private readonly confirmations: AccountConfirmationRepository,
    @Inject(AuthMetrics) private readonly metrics: AuthMetrics,
  ) {}

  async execute(confirmationToken: string): Promise<ConfirmAccountResult | null> {
    const now = new Date();
    const session = issueSessionToken(now);

    const confirmed = await this.confirmations.confirmAndStartSession({
      confirmationTokenHash: hashToken(confirmationToken),
      session: { tokenHash: session.tokenHash, expiresAt: session.expiresAt },
      now,
    });

    if (!confirmed) {
      this.logger.warn({ event: "auth.confirm_account.invalid_token" });
      this.metrics.record({
        event: "confirm_account",
        outcome: "failure",
        reason: "invalid_token",
      });
      return null;
    }

    this.logger.log({ event: "auth.confirm_account.confirmed", userId: confirmed.user.id });
    this.metrics.record({ event: "confirm_account", outcome: "success" });
    this.logger.log({
      event: "auth.session.created",
      userId: confirmed.user.id,
      sessionId: confirmed.sessionId,
    });

    return {
      user: confirmed.user,
      sessionToken: session.token,
      sessionExpiresAt: session.expiresAt,
    };
  }
}
