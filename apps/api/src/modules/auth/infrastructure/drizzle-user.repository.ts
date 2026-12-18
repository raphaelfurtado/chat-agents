import { Inject, Injectable } from "@nestjs/common";
import { DatabaseService } from "../../shared/database/database.service";
import { type NewUserWithConfirmationToken, UserRepository } from "../domain/user.repository";
import { accountConfirmationTokens, users } from "./auth.schema";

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
}
