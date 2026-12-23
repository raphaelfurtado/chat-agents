import { Module } from "@nestjs/common";
import { SharedModule } from "../shared/shared.module";
import { ConfirmAccountUseCase } from "./application/confirm-account.use-case";
import { GetSessionUseCase } from "./application/get-session.use-case";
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
import { ConfirmAccountHandler } from "./interface/confirm-account.handler";
import { GetSessionHandler } from "./interface/get-session.handler";
import { RequestPasswordResetHandler } from "./interface/request-password-reset.handler";
import { ResetPasswordHandler } from "./interface/reset-password.handler";
import { SessionGuard } from "./interface/session.guard";
import { SignInHandler } from "./interface/sign-in.handler";
import { SignOutHandler } from "./interface/sign-out.handler";
import { SignUpHandler } from "./interface/sign-up.handler";

@Module({
  imports: [SharedModule],
  controllers: [
    SignUpHandler,
    ConfirmAccountHandler,
    GetSessionHandler,
    SignInHandler,
    SignOutHandler,
    RequestPasswordResetHandler,
    ResetPasswordHandler,
  ],
  providers: [
    SignUpUseCase,
    ConfirmAccountUseCase,
    GetSessionUseCase,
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
