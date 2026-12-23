import { Injectable } from "@nestjs/common";
import type { PublicUser } from "../domain/public-user";
import type { AuthenticatedSession } from "../domain/session.repository";

/** Returns the person behind a session already authenticated by `SessionGuard`. */
@Injectable()
export class GetSessionUseCase {
  execute(session: AuthenticatedSession): PublicUser {
    return session.user;
  }
}
