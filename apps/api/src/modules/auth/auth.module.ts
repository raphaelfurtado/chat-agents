import { Module } from "@nestjs/common";
import { SharedModule } from "../shared/shared.module";
import { RequestPasswordResetUseCase } from "./application/request-password-reset.use-case";
import { SignUpUseCase } from "./application/sign-up.use-case";
import { PasswordHasher } from "./domain/password-hasher";
import { PasswordResetTokenRepository } from "./domain/password-reset-token.repository";
import { UserRepository } from "./domain/user.repository";
import { BcryptPasswordHasher } from "./infrastructure/bcrypt-password-hasher";
import { DrizzlePasswordResetTokenRepository } from "./infrastructure/drizzle-password-reset-token.repository";
import { DrizzleUserRepository } from "./infrastructure/drizzle-user.repository";
import { AuthController } from "./interface/auth.controller";
import { PasswordResetController } from "./interface/password-reset.controller";

@Module({
  imports: [SharedModule],
  controllers: [AuthController, PasswordResetController],
  providers: [
    SignUpUseCase,
    RequestPasswordResetUseCase,
    { provide: UserRepository, useClass: DrizzleUserRepository },
    { provide: PasswordHasher, useClass: BcryptPasswordHasher },
    { provide: PasswordResetTokenRepository, useClass: DrizzlePasswordResetTokenRepository },
  ],
})
export class AuthModule {}
