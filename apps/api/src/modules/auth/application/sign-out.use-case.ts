import { Inject, Injectable, Logger } from "@nestjs/common";
import { AuthMetrics } from "../domain/auth-metrics";
import { type AuthenticatedSession, SessionRepository } from "../domain/session.repository";

/** Ends the current session; the next requests with its cookie get 401. */
@Injectable()
export class SignOutUseCase {
  private readonly logger = new Logger(SignOutUseCase.name);

  constructor(
    @Inject(SessionRepository) private readonly sessions: SessionRepository,
    @Inject(AuthMetrics) private readonly metrics: AuthMetrics,
  ) {}

  async execute(session: AuthenticatedSession): Promise<void> {
    await this.sessions.revoke(session.sessionId, new Date());

    this.logger.log({
      event: "auth.sign_out",
      userId: session.user.id,
      sessionId: session.sessionId,
    });
    this.metrics.record({ event: "sign_out", outcome: "success" });
  }
}
