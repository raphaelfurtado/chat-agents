import { Inject, Injectable, Logger } from "@nestjs/common";
import { EmailService } from "../../shared/email/email.service";
import { AuthMetrics } from "../domain/auth-metrics";
import { PasswordHasher } from "../domain/password-hasher";
import type { PublicUser } from "../domain/public-user";
import { SessionRepository } from "../domain/session.repository";
import { issueSessionToken } from "../domain/session-token";
import { UserRepository } from "../domain/user.repository";
import { buildNewSessionEmail } from "./new-session-email";

export type SignInInput = {
  /** Already trimmed and lower-cased. */
  email: string;
  password: string;
  userAgent: string | undefined;
};

export type SignInResult =
  | { status: "invalid_credentials" }
  | { status: "unconfirmed" }
  | {
      status: "signed_in";
      user: PublicUser;
      /** Raw session token for the cookie; never logged nor stored. */
      sessionToken: string;
      sessionExpiresAt: Date;
    };

/**
 * Signs a confirmed person in with email and password. The new session replaces any earlier
 * one, and the person is emailed about it outside the request path.
 */
@Injectable()
export class SignInUseCase {
  private readonly logger = new Logger(SignInUseCase.name);

  constructor(
    @Inject(UserRepository) private readonly users: UserRepository,
    @Inject(PasswordHasher) private readonly passwordHasher: PasswordHasher,
    @Inject(SessionRepository) private readonly sessions: SessionRepository,
    @Inject(EmailService) private readonly emailService: EmailService,
    @Inject(AuthMetrics) private readonly metrics: AuthMetrics,
  ) {}

  async execute(input: SignInInput): Promise<SignInResult> {
    const account = await this.users.findCredentialsByEmail(input.email);
    // Always verify, even for unknown emails, so timing does not reveal registrations.
    const passwordMatches = await this.passwordHasher.verify(
      input.password,
      account?.passwordHash ?? null,
    );

    if (!account || !passwordMatches) {
      this.logger.warn({ event: "auth.sign_in.failed", reason: "invalid_credentials" });
      this.metrics.record({ event: "sign_in", outcome: "failure", reason: "invalid_credentials" });
      return { status: "invalid_credentials" };
    }

    if (!account.confirmedAt) {
      this.logger.warn({
        event: "auth.sign_in.failed",
        reason: "unconfirmed",
        userId: account.user.id,
      });
      this.metrics.record({ event: "sign_in", outcome: "failure", reason: "unconfirmed" });
      return { status: "unconfirmed" };
    }

    const now = new Date();
    const session = issueSessionToken(now);
    const { sessionId, revokedCount } = await this.sessions.start(
      { userId: account.user.id, tokenHash: session.tokenHash, expiresAt: session.expiresAt },
      now,
    );

    if (revokedCount > 0) {
      this.logger.log({
        event: "auth.session.revoked",
        reason: "new_session",
        userId: account.user.id,
        count: revokedCount,
      });
    }
    this.logger.log({ event: "auth.session.created", userId: account.user.id, sessionId });
    this.logger.log({ event: "auth.sign_in.succeeded", userId: account.user.id, sessionId });
    this.metrics.record({ event: "sign_in", outcome: "success" });

    this.sendNewSessionEmail(account.user, now, input.userAgent);

    return {
      status: "signed_in",
      user: account.user,
      sessionToken: session.token,
      sessionExpiresAt: session.expiresAt,
    };
  }

  private sendNewSessionEmail(user: PublicUser, signedInAt: Date, userAgent: string | undefined) {
    const message = buildNewSessionEmail({
      to: user.email,
      firstName: user.firstName,
      signedInAt,
      userAgent,
    });

    this.emailService.send(message).catch((error: unknown) => {
      this.logger.error({
        event: "auth.sign_in.new_session_email_failed",
        userId: user.id,
        reason: error instanceof Error ? error.message : "unknown",
      });
    });
  }
}
