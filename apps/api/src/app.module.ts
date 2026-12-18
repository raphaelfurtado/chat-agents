import { Module } from "@nestjs/common";
import { AuthModule } from "./modules/auth/auth.module";
import { HealthModule } from "./modules/health/health.module";
import { SharedModule } from "./modules/shared/shared.module";

@Module({
  imports: [SharedModule, HealthModule, AuthModule],
})
export class AppModule {}
