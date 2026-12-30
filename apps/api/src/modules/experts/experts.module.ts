import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { ListExpertsUseCase } from "./application/list-experts.use-case";
import { ListExpertsHandler } from "./interface/list-experts.handler";

@Module({
  imports: [AuthModule],
  controllers: [ListExpertsHandler],
  providers: [ListExpertsUseCase],
})
export class ExpertsModule {}
