import { tracingChannel } from "node:diagnostics_channel";
import { metrics, SpanStatusCode, trace } from "@opentelemetry/api";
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
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startDatabaseTelemetry } from "./database-telemetry";

/** Publishes one finished query the way postgres.js does. */
const publishQuery = (query: string, outcome: { count?: number; error?: unknown }) => {
  const channel = tracingChannel("postgres:query");
  const message = { query, database: "app", queued: 100, complete: 350, ...outcome };
  channel.start.publish(message);
  channel.asyncEnd.publish(message);
};

describe("startDatabaseTelemetry", () => {
  const spanExporter = new InMemorySpanExporter();
  const tracerProvider = new TracerProvider({
    spanProcessors: [new SimpleSpanProcessor({ exporter: spanExporter })],
  });
  const metricExporter = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
  const meterProvider = new MeterProvider({
    readers: [
      new PeriodicExportingMetricReader({ exporter: metricExporter, exportIntervalMillis: 60_000 }),
    ],
  });
  let stop: () => void;

  const dataPoints = async (name: string) => {
    metricExporter.reset();
    await meterProvider.forceFlush();
    return metricExporter
      .getMetrics()
      .flatMap((resource) => resource.scopeMetrics)
      .flatMap((scope) => scope.metrics)
      .filter((metric) => metric.descriptor.name === name)
      .flatMap((metric) => metric.dataPoints as { attributes: object; value: unknown }[]);
  };

  beforeAll(() => {
    trace.setGlobalTracerProvider(tracerProvider);
    metrics.setGlobalMeterProvider(meterProvider);
    stop = startDatabaseTelemetry();
  });

  beforeEach(() => spanExporter.reset());

  afterAll(async () => {
    stop();
    trace.disable();
    metrics.disable();
    await Promise.all([tracerProvider.shutdown(), meterProvider.shutdown()]);
  });

  it("records a span and the duration of a query by operation and table", async () => {
    const query = 'select "id" from "users" where "users"."email" = $1 for update';
    publishQuery(query, { count: 1 });

    const [span] = spanExporter.getFinishedSpans();
    expect(span?.name).toBe("SELECT users");
    expect(span?.attributes).toMatchObject({
      "db.system.name": "postgresql",
      "db.operation.name": "SELECT",
      "db.collection.name": "users",
      "db.query.text": query,
      "db.response.returned_rows": 1,
    });

    const points = await dataPoints("db.client.operation.duration");
    const point = points.find(
      ({ attributes }) => (attributes as Record<string, unknown>)["db.collection.name"] === "users",
    );
    expect(point?.value).toMatchObject({ count: 1, sum: 0.25 });
  });

  it.each([
    ['insert into "sessions" ("id") values ($1)', "INSERT sessions"],
    ['update "public"."users" set "name" = $1', "UPDATE users"],
    ['delete from "sessions"', "DELETE sessions"],
    ["begin ", "BEGIN"],
    ["listen channel", "OTHER"],
  ])("names %s as %s", (query, name) => {
    publishQuery(query, {});
    expect(spanExporter.getFinishedSpans()[0]?.name).toBe(name);
  });

  it("records the error code and never the message, which can quote row values", async () => {
    const error = Object.assign(new Error("Key (email)=(ada@example.com) already exists"), {
      code: "23505",
    });
    publishQuery('insert into "users" ("email") values ($1)', { error });

    const [span] = spanExporter.getFinishedSpans();
    expect(span?.status).toEqual({ code: SpanStatusCode.ERROR, message: "23505" });
    expect(span?.attributes["error.type"]).toBe("23505");
    expect(JSON.stringify([span?.attributes, span?.events])).not.toContain("ada@example.com");
    expect(JSON.stringify(await dataPoints("db.client.operation.duration"))).toContain("23505");
  });

  it("listens to the channels of the installed driver", async () => {
    // Nothing listens on port 1, so the real driver fails to connect.
    const sql = postgres("postgres://user:secret@127.0.0.1:1/app", { connect_timeout: 1 });
    await expect(sql`select 1 from users`).rejects.toThrow("ECONNREFUSED");
    await expect(sql.begin((tx) => tx`select 1`)).rejects.toThrow("ECONNREFUSED");
    await sql.end({ timeout: 1 });

    expect(spanExporter.getFinishedSpans()[0]?.attributes["error.type"]).toBe("ECONNREFUSED");
    expect(await dataPoints("db.client.connection.create_time")).toContainEqual(
      expect.objectContaining({ attributes: { "error.type": "ECONNREFUSED" } }),
    );
    expect(await dataPoints("db.client.transactions")).toContainEqual(
      expect.objectContaining({ attributes: { outcome: "error" }, value: 1 }),
    );
    expect((await dataPoints("db.client.operation.active"))[0]?.value).toBe(0);
    expect((await dataPoints("db.client.connection.pending_requests"))[0]?.value).toBe(0);
  });
});
