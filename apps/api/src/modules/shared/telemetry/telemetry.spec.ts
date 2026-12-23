import { trace } from "@opentelemetry/api";
import type { ReadableSpan } from "@opentelemetry/sdk-trace";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startTelemetry } from "./telemetry";

describe("startTelemetry", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("adds OTEL_RESOURCE_ATTRIBUTES to the resource, without replacing the service name", async () => {
    vi.stubEnv("OTEL_RESOURCE_ATTRIBUTES", "service.instance.id=load-test,service.name=other");

    const telemetry = startTelemetry({
      serviceName: "chat-agents-api",
      tracesEndpoint: "http://127.0.0.1:1/v1/traces",
      metricsEndpoint: undefined,
      logsEndpoint: undefined,
      metricExportIntervalMillis: 15_000,
    });

    try {
      // Never ended, so nothing is exported.
      const span = trace.getTracer("test").startSpan("probe") as unknown as ReadableSpan;

      expect(span.resource.attributes).toMatchObject({
        "service.name": "chat-agents-api",
        "service.instance.id": "load-test",
      });
    } finally {
      await telemetry.shutdown();
    }
  });
});
