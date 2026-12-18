import { Module } from "@nestjs/common";
import { SharedModule } from "../shared/shared.module";
import { SignUpUseCase } from "./application/sign-up.use-case";
import { PasswordHasher } from "./domain/password-hasher";
import { UserRepository } from "./domain/user.repository";
import { BcryptPasswordHasher } from "./infrastructure/bcrypt-password-hasher";
import { DrizzleUserRepository } from "./infrastructure/drizzle-user.repository";
import { AuthController } from "./interface/auth.controller";

@Module({
  imports: [SharedModule],
  controllers: [AuthController],
  providers: [
    SignUpUseCase,
    { provide: UserRepository, useClass: DrizzleUserRepository },
    { provide: PasswordHasher, useClass: BcryptPasswordHasher },
  ],
})
export class AuthModule {}
