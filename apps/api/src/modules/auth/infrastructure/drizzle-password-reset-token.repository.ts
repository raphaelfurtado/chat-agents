import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { DatabaseService } from "../../shared/database/database.service";
import {
  type PasswordResetRecipient,
  type PasswordResetResult,
  PasswordResetTokenRepository,
  type ResetPasswordInput,
  type ValidPasswordResetToken,
} from "../domain/password-reset-token.repository";
import { users } from "./auth.schema";
import { revokeActiveSessions } from "./drizzle-session.repository";
import { passwordResetTokens } from "./password-reset-token.schema";

@Injectable()
export class DrizzlePasswordResetTokenRepository extends PasswordResetTokenRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  issueForEmail(
    email: string,
    token: { tokenHash: string; expiresAt: Date },
  ): Promise<PasswordResetRecipient | null> {
    return this.database.db.transaction(async (tx) => {
      // Matches the unique index on lower(email).
      const [user] = await tx
        .select({ userId: users.id, email: users.email, firstName: users.firstName })
        .from(users)
        .where(eq(sql`lower(${users.email})`, email.toLowerCase()))
        .limit(1);

      if (!user) {
        return null;
      }

      await tx
        .delete(passwordResetTokens)
        .where(
          and(eq(passwordResetTokens.userId, user.userId), isNull(passwordResetTokens.usedAt)),
        );

      await tx.insert(passwordResetTokens).values({
        userId: user.userId,
        tokenHash: token.tokenHash,
        expiresAt: token.expiresAt,
      });

      return user;
    });
  }

  async findValidByHash(
    tokenHash: string,
    now: Date = new Date(),
  ): Promise<ValidPasswordResetToken | null> {
    const [token] = await this.database.db
      .select({
        id: passwordResetTokens.id,
        userId: passwordResetTokens.userId,
        expiresAt: passwordResetTokens.expiresAt,
      })
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now),
        ),
      )
      .limit(1);

    return token ?? null;
  }

  async markAsUsed(tokenId: string, usedAt: Date = new Date()): Promise<boolean> {
    const updated = await this.database.db
      .update(passwordResetTokens)
      .set({ usedAt })
      .where(and(eq(passwordResetTokens.id, tokenId), isNull(passwordResetTokens.usedAt)))
      .returning({ id: passwordResetTokens.id });

    return updated.length > 0;
  }

  resetPassword(input: ResetPasswordInput): Promise<PasswordResetResult | null> {
    return this.database.db.transaction(async (tx) => {
      // Conditional update: concurrent requests with the same token can only use it once.
      const [token] = await tx
        .update(passwordResetTokens)
        .set({ usedAt: input.now })
        .where(
          and(
            eq(passwordResetTokens.tokenHash, input.tokenHash),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, input.now),
          ),
        )
        .returning({ userId: passwordResetTokens.userId });

      if (!token) {
        return null;
      }

      const [user] = await tx
        .update(users)
        .set({ passwordHash: input.passwordHash, updatedAt: input.now })
        .where(eq(users.id, token.userId))
        .returning({ userId: users.id, email: users.email, firstName: users.firstName });

      if (!user) {
        throw new Error("Password reset token points to a missing user.");
      }

      const revokedSessions = await revokeActiveSessions(tx, user.userId, input.now);

      return { ...user, revokedSessions };
    });
  }
}
