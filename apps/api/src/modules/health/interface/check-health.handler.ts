import { Controller, Get, Inject } from "@nestjs/common";
import { CheckHealthUseCase, type HealthStatus } from "../application/check-health.use-case";

@Controller("health")
export class CheckHealthHandler {
  constructor(@Inject(CheckHealthUseCase) private readonly checkHealth: CheckHealthUseCase) {}

  @Get()
  handle(): HealthStatus {
    return this.checkHealth.execute();
  }
}
