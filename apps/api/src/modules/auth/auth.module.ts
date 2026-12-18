import { Module } from "@nestjs/common";
import { SharedModule } from "../shared/shared.module";
import { ConfirmAccountUseCase } from "./application/confirm-account.use-case";
import { SignUpUseCase } from "./application/sign-up.use-case";
import { AccountConfirmationRepository } from "./domain/account-confirmation.repository";
import { PasswordHasher } from "./domain/password-hasher";
import { SessionRepository } from "./domain/session.repository";
import { UserRepository } from "./domain/user.repository";
import { BcryptPasswordHasher } from "./infrastructure/bcrypt-password-hasher";
import { DrizzleAccountConfirmationRepository } from "./infrastructure/drizzle-account-confirmation.repository";
import { DrizzleSessionRepository } from "./infrastructure/drizzle-session.repository";
import { DrizzleUserRepository } from "./infrastructure/drizzle-user.repository";
import { AuthController } from "./interface/auth.controller";
import { ConfirmAccountController } from "./interface/confirm-account.controller";
import { SessionController } from "./interface/session.controller";
import { SessionGuard } from "./interface/session.guard";

@Module({
  imports: [SharedModule],
  controllers: [AuthController, ConfirmAccountController, SessionController],
  providers: [
    SignUpUseCase,
    ConfirmAccountUseCase,
    SessionGuard,
    { provide: UserRepository, useClass: DrizzleUserRepository },
    { provide: PasswordHasher, useClass: BcryptPasswordHasher },
    { provide: AccountConfirmationRepository, useClass: DrizzleAccountConfirmationRepository },
    { provide: SessionRepository, useClass: DrizzleSessionRepository },
  ],
  // Reused by the next auth specs and by any module guarding endpoints with SessionGuard.
  exports: [SessionRepository, SessionGuard],
})
export class AuthModule {}
