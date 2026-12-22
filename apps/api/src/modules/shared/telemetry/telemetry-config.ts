export const DEFAULT_SERVICE_NAME = "chat-agents-api";
const METRIC_EXPORT_INTERVAL_MILLIS = 15_000;

/** Which signals the API exports, and where. A signal without an endpoint is not exported. */
export type TelemetryConfig = {
  serviceName: string;
  tracesEndpoint: string | undefined;
  metricsEndpoint: string | undefined;
  logsEndpoint: string | undefined;
  metricExportIntervalMillis: number;
};

type TelemetryEnv = Record<string, string | undefined>;

function nonBlank(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Reads the telemetry setup from the standard OpenTelemetry variables. Telemetry is opt-in: it is
 * only on when at least one per-signal endpoint is set and `OTEL_SDK_DISABLED` is not `true`. The
 * generic `OTEL_EXPORTER_OTLP_ENDPOINT` is deliberately ignored, so nothing is ever sent to the
 * SDK's `localhost:4318` default when the LGTM stack is not configured.
 *
 * @returns `null` when telemetry is off.
 */
export function resolveTelemetryConfig(env: TelemetryEnv): TelemetryConfig | null {
  if (env.OTEL_SDK_DISABLED?.trim().toLowerCase() === "true") {
    return null;
  }

  const tracesEndpoint = nonBlank(env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT);
  const metricsEndpoint = nonBlank(env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT);
  const logsEndpoint = nonBlank(env.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT);

  if (!tracesEndpoint && !metricsEndpoint && !logsEndpoint) {
    return null;
  }

  return {
    serviceName: nonBlank(env.OTEL_SERVICE_NAME) ?? DEFAULT_SERVICE_NAME,
    tracesEndpoint,
    metricsEndpoint,
    logsEndpoint,
    metricExportIntervalMillis: METRIC_EXPORT_INTERVAL_MILLIS,
  };
}
