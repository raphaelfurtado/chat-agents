import { Module } from "@nestjs/common";
import { AuthModule } from "./modules/auth/auth.module";
import { ChatModule } from "./modules/chat/chat.module";
import { ExpertsModule } from "./modules/experts/experts.module";
import { HealthModule } from "./modules/health/health.module";
import { SharedModule } from "./modules/shared/shared.module";
import { SourcesModule } from "./modules/sources/sources.module";

@Module({
  imports: [SharedModule, HealthModule, AuthModule, ExpertsModule, SourcesModule, ChatModule],
})
export class AppModule {}
