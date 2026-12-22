import { describe, expect, it } from "vitest";
import { resolveTelemetryConfig } from "./telemetry-config";

const ALL_ENDPOINTS = {
  OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "http://localhost:4318/v1/traces",
  OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: "http://localhost:9009/otlp/v1/metrics",
  OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: "http://localhost:3100/otlp/v1/logs",
};

describe("resolveTelemetryConfig", () => {
  it("disables telemetry when no signal endpoint is set", () => {
    expect(resolveTelemetryConfig({})).toBeNull();
  });

  it("ignores the generic OTLP endpoint, so nothing falls back to localhost:4318", () => {
    expect(
      resolveTelemetryConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: "http://localhost:4318" }),
    ).toBeNull();
  });

  it("disables telemetry when OTEL_SDK_DISABLED is true, even with endpoints", () => {
    expect(resolveTelemetryConfig({ ...ALL_ENDPOINTS, OTEL_SDK_DISABLED: "true" })).toBeNull();
    expect(resolveTelemetryConfig({ ...ALL_ENDPOINTS, OTEL_SDK_DISABLED: " TRUE " })).toBeNull();
  });

  it("enables every signal whose endpoint is set", () => {
    expect(resolveTelemetryConfig({ ...ALL_ENDPOINTS, OTEL_SDK_DISABLED: "false" })).toEqual({
      serviceName: "chat-agents-api",
      tracesEndpoint: ALL_ENDPOINTS.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT,
      metricsEndpoint: ALL_ENDPOINTS.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT,
      logsEndpoint: ALL_ENDPOINTS.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT,
      metricExportIntervalMillis: 15_000,
    });
  });

  it("enables only the signals that have an endpoint", () => {
    expect(
      resolveTelemetryConfig({
        OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: ALL_ENDPOINTS.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT,
        OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: "  ",
      }),
    ).toEqual({
      serviceName: "chat-agents-api",
      tracesEndpoint: ALL_ENDPOINTS.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT,
      metricsEndpoint: undefined,
      logsEndpoint: undefined,
      metricExportIntervalMillis: 15_000,
    });
  });

  it("uses OTEL_SERVICE_NAME when set", () => {
    expect(
      resolveTelemetryConfig({ ...ALL_ENDPOINTS, OTEL_SERVICE_NAME: "api-worktree" })?.serviceName,
    ).toBe("api-worktree");
  });
});
