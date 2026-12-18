import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { AuthenticatedSession } from "../domain/session.repository";
import type { AuthenticatedRequest } from "./session.guard";

/** Injects the session resolved by `SessionGuard`; use only on guarded handlers. */
export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedSession => {
    const session = context.switchToHttp().getRequest<AuthenticatedRequest>().authSession;

    if (!session) {
      throw new Error("CurrentSession requires SessionGuard on the handler.");
    }

    return session;
  },
);
