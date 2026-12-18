import { Inject, Injectable } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
import { DatabaseService } from "../../shared/database/database.service";
import {
  type NewUserWithConfirmationToken,
  type UserCredentials,
  UserRepository,
} from "../domain/user.repository";
import { accountConfirmationTokens, users } from "./auth.schema";
import { publicUserColumns } from "./drizzle-session.repository";

@Injectable()
export class DrizzleUserRepository extends UserRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  createWithConfirmationToken(input: NewUserWithConfirmationToken): Promise<string | null> {
    return this.database.db.transaction(async (tx) => {
      // The unique index on lower(email) turns duplicates (including concurrent ones) into a no-op.
      const [user] = await tx
        .insert(users)
        .values({
          firstName: input.firstName,
          lastName: input.lastName,
          email: input.email,
          passwordHash: input.passwordHash,
        })
        .onConflictDoNothing()
        .returning({ id: users.id });

      if (!user) {
        return null;
      }

      await tx.insert(accountConfirmationTokens).values({
        userId: user.id,
        tokenHash: input.confirmationToken.tokenHash,
        expiresAt: input.confirmationToken.expiresAt,
      });

      return user.id;
    });
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    // Matches the unique index on lower(email).
    const [row] = await this.database.db
      .select({
        user: publicUserColumns,
        passwordHash: users.passwordHash,
        confirmedAt: users.confirmedAt,
      })
      .from(users)
      .where(eq(sql`lower(${users.email})`, email.toLowerCase()))
      .limit(1);

    return row ?? null;
  }
}
