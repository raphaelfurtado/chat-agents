import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { DatabaseService } from "../../shared/database/database.service";
import {
  AccountConfirmationRepository,
  type ConfirmAccountInput,
} from "../domain/account-confirmation.repository";
import type { AuthenticatedSession } from "../domain/session.repository";
import { accountConfirmationTokens, users } from "./auth.schema";
import { insertSession, publicUserColumns } from "./drizzle-session.repository";

@Injectable()
export class DrizzleAccountConfirmationRepository extends AccountConfirmationRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  confirmAndStartSession(input: ConfirmAccountInput): Promise<AuthenticatedSession | null> {
    return this.database.db.transaction(async (tx) => {
      // Conditional update: concurrent requests with the same token can only use it once.
      const [token] = await tx
        .update(accountConfirmationTokens)
        .set({ usedAt: input.now })
        .where(
          and(
            eq(accountConfirmationTokens.tokenHash, input.confirmationTokenHash),
            isNull(accountConfirmationTokens.usedAt),
            gt(accountConfirmationTokens.expiresAt, input.now),
          ),
        )
        .returning({ userId: accountConfirmationTokens.userId });

      if (!token) {
        return null;
      }

      const [user] = await tx
        .update(users)
        .set({
          confirmedAt: sql`coalesce(${users.confirmedAt}, ${input.now})`,
          updatedAt: input.now,
        })
        .where(eq(users.id, token.userId))
        .returning(publicUserColumns);

      if (!user) {
        throw new Error("Confirmation token points to a missing user.");
      }

      const sessionId = await insertSession(tx, { userId: user.id, ...input.session });

      return { sessionId, user };
    });
  }
}
