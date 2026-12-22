import { Injectable } from "@nestjs/common";
import { type Counter, metrics } from "@opentelemetry/api";
import { AuthMetrics, type AuthEventRecord } from "../domain/auth-metrics";

/**
 * Records auth outcomes on the `auth.events` OpenTelemetry counter (`auth_events_total` in
 * Mimir). Without a registered MeterProvider the counter is a no-op.
 */
@Injectable()
export class OtelAuthMetrics extends AuthMetrics {
  private readonly events: Counter = metrics
    .getMeter("chat-agents-api")
    .createCounter("auth.events", {
      description: "Auth flow runs by event, outcome and failure reason.",
      unit: "{event}",
    });

  override record(record: AuthEventRecord): void {
    this.events.add(
      1,
      "reason" in record
        ? { event: record.event, outcome: record.outcome, reason: record.reason }
        : { event: record.event, outcome: record.outcome },
    );
  }
}
