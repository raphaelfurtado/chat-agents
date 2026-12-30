import { Injectable } from "@nestjs/common";
import { type Counter, type Histogram, metrics } from "@opentelemetry/api";
import { type AnswerRecord, ChatMetrics } from "../domain/chat-metrics";
import type { MediaKind } from "../domain/conversation";

const SECONDS_BUCKETS = [0.25, 0.5, 1, 2, 4, 8, 15, 30, 60, 120, 300];

/** Records answers on `chat.answers`, their timings and the media they generated. */
@Injectable()
export class OtelChatMetrics extends ChatMetrics {
  private readonly answers: Counter;
  private readonly duration: Histogram;
  private readonly firstText: Histogram;
  private readonly media: Counter;

  constructor() {
    super();
    const meter = metrics.getMeter("chat-agents-api");
    const advice = { explicitBucketBoundaries: SECONDS_BUCKETS };

    this.answers = meter.createCounter("chat.answers", {
      description: "Answers by expert, status and failure reason.",
      unit: "{answer}",
    });
    this.duration = meter.createHistogram("chat.answer.duration", {
      description: "Time until an answer is finished, by expert and status.",
      unit: "s",
      advice,
    });
    this.firstText = meter.createHistogram("chat.answer.first_text", {
      description: "Time until the first text of an answer, by expert.",
      unit: "s",
      advice,
    });
    this.media = meter.createCounter("chat.media", {
      description: "Generated images and videos.",
      unit: "{media}",
    });
  }

  override recordAnswer(record: AnswerRecord): void {
    const { expert, status, failure, durationSeconds, firstTextSeconds } = record;

    this.answers.add(1, { expert, status, ...(failure ? { reason: failure } : {}) });
    this.duration.record(durationSeconds, { expert, status });
    if (firstTextSeconds !== null) this.firstText.record(firstTextSeconds, { expert });
  }

  override recordMedia(kind: MediaKind): void {
    this.media.add(1, { kind });
  }
}
