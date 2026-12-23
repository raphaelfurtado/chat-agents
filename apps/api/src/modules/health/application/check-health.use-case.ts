import { Injectable } from "@nestjs/common";

export type HealthStatus = { status: "ok" };

/** Reports that the API process is up; it does not check the database or other services. */
@Injectable()
export class CheckHealthUseCase {
  execute(): HealthStatus {
    return { status: "ok" };
  }
}
