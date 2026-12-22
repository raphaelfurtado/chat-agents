import { Module } from "@nestjs/common";
import { SharedModule } from "../shared/shared.module";
import { ConfirmAccountUseCase } from "./application/confirm-account.use-case";
import { RequestPasswordResetUseCase } from "./application/request-password-reset.use-case";
import { ResetPasswordUseCase } from "./application/reset-password.use-case";
import { SignInUseCase } from "./application/sign-in.use-case";
import { SignOutUseCase } from "./application/sign-out.use-case";
import { SignUpUseCase } from "./application/sign-up.use-case";
import { AccountConfirmationRepository } from "./domain/account-confirmation.repository";
import { AuthMetrics } from "./domain/auth-metrics";
import { PasswordHasher } from "./domain/password-hasher";
import { PasswordResetTokenRepository } from "./domain/password-reset-token.repository";
import { SessionRepository } from "./domain/session.repository";
import { UserRepository } from "./domain/user.repository";
import { BcryptPasswordHasher } from "./infrastructure/bcrypt-password-hasher";
import { DrizzleAccountConfirmationRepository } from "./infrastructure/drizzle-account-confirmation.repository";
import { DrizzlePasswordResetTokenRepository } from "./infrastructure/drizzle-password-reset-token.repository";
import { DrizzleSessionRepository } from "./infrastructure/drizzle-session.repository";
import { DrizzleUserRepository } from "./infrastructure/drizzle-user.repository";
import { OtelAuthMetrics } from "./infrastructure/otel-auth-metrics";
import { AuthController } from "./interface/auth.controller";
import { ConfirmAccountController } from "./interface/confirm-account.controller";
import { PasswordResetController } from "./interface/password-reset.controller";
import { SessionController } from "./interface/session.controller";
import { SessionGuard } from "./interface/session.guard";
import { SignInController } from "./interface/sign-in.controller";

@Module({
  imports: [SharedModule],
  controllers: [
    AuthController,
    ConfirmAccountController,
    SessionController,
    PasswordResetController,
    SignInController,
  ],
  providers: [
    SignUpUseCase,
    ConfirmAccountUseCase,
    RequestPasswordResetUseCase,
    ResetPasswordUseCase,
    SignInUseCase,
    SignOutUseCase,
    SessionGuard,
    { provide: UserRepository, useClass: DrizzleUserRepository },
    { provide: PasswordHasher, useClass: BcryptPasswordHasher },
    { provide: AccountConfirmationRepository, useClass: DrizzleAccountConfirmationRepository },
    { provide: SessionRepository, useClass: DrizzleSessionRepository },
    { provide: PasswordResetTokenRepository, useClass: DrizzlePasswordResetTokenRepository },
    { provide: AuthMetrics, useClass: OtelAuthMetrics },
  ],
  // Reused by the next auth specs and by any module guarding endpoints with SessionGuard.
  exports: [SessionRepository, SessionGuard],
})
export class AuthModule {}
