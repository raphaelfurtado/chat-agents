import { Injectable } from "@nestjs/common";
import { type Counter, metrics } from "@opentelemetry/api";
import { type SourceEventRecord, SourceMetrics } from "../domain/source-metrics";

/** Records source outcomes on the `sources.events` counter (`sources_events_total` in Mimir). */
@Injectable()
export class OtelSourceMetrics extends SourceMetrics {
  private readonly events: Counter = metrics
    .getMeter("chat-agents-api")
    .createCounter("sources.events", {
      description: "Sources by event, kind and failure or rejection reason.",
      unit: "{event}",
    });

  override record(record: SourceEventRecord): void {
    this.events.add(1, { ...record });
  }
}
