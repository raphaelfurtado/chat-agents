import { Module } from "@nestjs/common";
import { CheckHealthUseCase } from "./application/check-health.use-case";
import { CheckHealthHandler } from "./interface/check-health.handler";

@Module({
  controllers: [CheckHealthHandler],
  providers: [CheckHealthUseCase],
})
export class HealthModule {}
