import { context, logs, metrics, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import {
  InMemoryLogRecordExporter,
  LoggerProvider,
  SimpleLogRecordProcessor,
} from "@opentelemetry/sdk-logs";
import {
  AggregationTemporality,
  InMemoryMetricExporter,
  MeterProvider,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
  TracerProvider,
} from "@opentelemetry/sdk-trace";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createExpertApp, type ExpertApp, waitFor } from "../../../test/support/expert-app";
import { samplePng } from "../../../test/support/sample-files";
import { EXPERTS } from "../experts/domain/experts";
import { AppLogger } from "../shared/telemetry/app-logger";
import { startDatabaseTelemetry } from "../shared/telemetry/database-telemetry";

/** Texts of a person that must never reach Loki, Tempo or Mimir. */
const PRIVATE = {
  question: "zebra-question",
  answer: "zebra-answer",
  fileName: "zebra-file",
  document: "zebra-document",
  imageText: "zebra-image",
  url: "zebra-address",
  key: "zebra-key",
  providerError: "zebra-provider-error",
};

describe("observability of the chat and the sources", () => {
  let api: ExpertApp;
  let stopDatabaseTelemetry: () => void;
  const logExporter = new InMemoryLogRecordExporter();
  const loggerProvider = new LoggerProvider({
    processors: [new SimpleLogRecordProcessor({ exporter: logExporter })],
  });
  const spanExporter = new InMemorySpanExporter();
  const metricExporter = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
  const meterProvider = new MeterProvider({
    readers: [
      new PeriodicExportingMetricReader({ exporter: metricExporter, exportIntervalMillis: 60_000 }),
    ],
  });
  let exported = "";

  beforeAll(async () => {
    context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
    logs.setGlobalLoggerProvider(loggerProvider);
    metrics.setGlobalMeterProvider(meterProvider);
    trace.setGlobalTracerProvider(
      new TracerProvider({
        spanProcessors: [new SimpleSpanProcessor({ exporter: spanExporter })],
      } as ConstructorParameters<typeof TracerProvider>[0]),
    );
    stopDatabaseTelemetry = startDatabaseTelemetry();
    vi.spyOn(process.stdout, "write").mockReturnValue(true);
    vi.spyOn(process.stderr, "write").mockReturnValue(true);

    api = await createExpertApp({ configure: (app) => app.useLogger(new AppLogger()) });
    vi.stubEnv("OPENAI_API_KEY", PRIVATE.key);
    const ada = await api.signIn("ada@example.com");
    const settle = (id: string) =>
      waitFor(async () =>
        (await ada.get("/sources")).body.find(
          (source: { id: string; status: string }) =>
            source.id === id && source.status !== "processing",
        ),
      );

    const text = await ada.upload(`${PRIVATE.fileName}.txt`, PRIVATE.document);
    await settle(text.body.source.id);
    await ada.upload(`${PRIVATE.fileName}-2.txt`, PRIVATE.document);
    await ada.upload(`${PRIVATE.fileName}.exe`, "x");
    api.describeImage.mockRejectedValueOnce(new Error(PRIVATE.providerError));
    const image = await ada.upload(`${PRIVATE.fileName}.png`, samplePng);
    await settle(image.body.source.id);
    api.describeImage.mockResolvedValueOnce(PRIVATE.imageText);
    await ada.post(`/sources/${image.body.source.id}/retry`);
    await settle(image.body.source.id);
    await ada.post("/sources/urls", { url: `http://127.0.0.1/${PRIVATE.url}` });

    api.model.replyWith(`${PRIVATE.answer} [1]`);
    const { body } = await ada.post("/chats", { expertId: "cfo", text: PRIVATE.question });
    await (await ada.follow(body.id)).all();
    api.model.failWith(new Error(PRIVATE.providerError));
    await ada.post(`/chats/${body.id}/messages`, { expertId: "cto", text: PRIVATE.question });
    await (await ada.follow(body.id)).all();
    await ada.delete(`/sources/${text.body.source.id}`);

    await loggerProvider.forceFlush();
    await meterProvider.forceFlush();
    exported = JSON.stringify({
      logs: logExporter
        .getFinishedLogRecords()
        .map(({ body: message, attributes }) => ({ message, attributes })),
      spans: spanExporter
        .getFinishedSpans()
        .map(({ name, attributes, events, status }) => ({ name, attributes, events, status })),
      metrics: metricExporter
        .getMetrics()
        .flatMap((resource) => resource.scopeMetrics)
        .flatMap((scope) => scope.metrics)
        .map(({ descriptor, dataPoints }) => ({
          name: descriptor.name,
          points: dataPoints.map(({ attributes }) => attributes),
        })),
    });
  });

  afterAll(async () => {
    stopDatabaseTelemetry();
    vi.restoreAllMocks();
    await api.close();
    logs.disable();
    metrics.disable();
    trace.disable();
    context.disable();
  });

  it("logs and counts what happened", () => {
    for (const expected of [
      '"sources.added"',
      '"sources.ready"',
      '"sources.reused"',
      '"sources.rejected"',
      '"sources.failed"',
      '"sources.deleted"',
      '"chat.answer.started"',
      '"chat.answer.finished"',
      '"chat.answer.failed"',
      '{"name":"sources.events"',
      '{"name":"chat.answers"',
      '{"name":"chat.answer.duration"',
      '{"name":"chat.answer.first_text"',
      '{"expert":"cto","status":"failed","reason":"provider_failed"}',
      '{"event":"rejected","kind":"url","reason":"blocked_address"}',
    ]) {
      expect(exported).toContain(expected);
    }
  });

  it("never exports questions, answers, documents, names, addresses, keys or instructions", () => {
    for (const secret of [...Object.values(PRIVATE), "ada@example.com"]) {
      expect(exported).not.toContain(secret);
    }
    for (const { instructions } of EXPERTS) {
      expect(exported).not.toContain(instructions.slice(0, 40));
    }
  });
});
