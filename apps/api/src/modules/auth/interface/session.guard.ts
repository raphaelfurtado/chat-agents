import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { IncomingMessage } from "node:http";
import { hashToken } from "../domain/confirmation-token";
import { type AuthenticatedSession, SessionRepository } from "../domain/session.repository";
import { readSessionToken } from "./session-cookie";

export type AuthenticatedRequest = IncomingMessage & { authSession?: AuthenticatedSession };

/**
 * Lets the request through only with a known, unexpired and unrevoked session cookie,
 * and exposes the session as `request.authSession` (see `@CurrentSession()`).
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(SessionRepository) private readonly sessions: SessionRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readSessionToken(request.headers.cookie);

    if (!token) {
      throw new UnauthorizedException();
    }

    const session = await this.sessions.findActive(hashToken(token), new Date());

    if (!session) {
      throw new UnauthorizedException();
    }

    request.authSession = session;

    return true;
  }
}
