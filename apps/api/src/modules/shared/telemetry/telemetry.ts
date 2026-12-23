import { context, logs, metrics, propagation, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { type Instrumentation, registerInstrumentations } from "@opentelemetry/instrumentation";
import { ExpressInstrumentation, ExpressLayerType } from "@opentelemetry/instrumentation-express";
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http";
import { detectResources, envDetector, resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";
import { MeterProvider, PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { BatchSpanProcessor, TracerProvider } from "@opentelemetry/sdk-trace";
import { ATTR_SERVICE_NAME } from "@opentelemetry/semantic-conventions";
import { startDatabaseTelemetry } from "./database-telemetry";
import { startRuntimeMetrics } from "./runtime-metrics";
import type { TelemetryConfig } from "./telemetry-config";

/** Longest wait for the last batches when the process stops, so a down stack never hangs it. */
const SHUTDOWN_TIMEOUT_MILLIS = 2_000;

type Shutdownable = { shutdown(): Promise<void> };

export type Telemetry = {
  /** Flushes and stops every enabled signal; never rejects and never waits longer than 2 s. */
  shutdown(): Promise<void>;
};

/**
 * Starts the OpenTelemetry SDK for the signals that have an endpoint and registers it globally,
 * so `@opentelemetry/api` calls (traces, metrics and logs) anywhere in the API reach it.
 *
 * Must run before Nest, Express or `http` are loaded: the instrumentations patch those modules
 * when they are first required. Exporting is batched and asynchronous, so an unreachable stack
 * never slows down or fails a request; export errors go to the OTel diagnostics logger, which is
 * silent by default.
 */
export function startTelemetry(config: TelemetryConfig): Telemetry {
  // `OTEL_RESOURCE_ATTRIBUTES` tells instances apart (`service.instance.id`) when more than one
  // process exports under the same service name; otherwise their metric series would collide.
  const resource = detectResources({ detectors: [envDetector] }).merge(
    resourceFromAttributes({ [ATTR_SERVICE_NAME]: config.serviceName }),
  );
  const providers: Shutdownable[] = [];

  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
  propagation.setGlobalPropagator(new W3CTraceContextPropagator());

  if (config.tracesEndpoint) {
    const tracerProvider = new TracerProvider({
      resource,
      spanProcessors: [
        new BatchSpanProcessor({ exporter: new OTLPTraceExporter({ url: config.tracesEndpoint }) }),
      ],
    });
    trace.setGlobalTracerProvider(tracerProvider);
    providers.push(tracerProvider);
  }

  if (config.metricsEndpoint) {
    const meterProvider = new MeterProvider({
      resource,
      readers: [
        new PeriodicExportingMetricReader({
          exporter: new OTLPMetricExporter({ url: config.metricsEndpoint }),
          exportIntervalMillis: config.metricExportIntervalMillis,
          // Must not exceed the interval (the SDK default of 30 s would be clamped with a warning).
          exportTimeoutMillis: config.metricExportIntervalMillis / 2,
        }),
      ],
    });
    metrics.setGlobalMeterProvider(meterProvider);
    providers.push(meterProvider);
  }

  if (config.logsEndpoint) {
    const loggerProvider = new LoggerProvider({
      resource,
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({ url: config.logsEndpoint }),
        }),
      ],
    });
    logs.setGlobalLoggerProvider(loggerProvider);
    providers.push(loggerProvider);
  }

  // Spans and the http.server.request.duration metric both come from these instrumentations.
  const disableInstrumentations =
    config.tracesEndpoint || config.metricsEndpoint
      ? registerInstrumentations({ instrumentations: httpInstrumentations() })
      : () => undefined;
  const stopDatabaseTelemetry =
    config.tracesEndpoint || config.metricsEndpoint ? startDatabaseTelemetry() : () => undefined;
  const stopRuntimeMetrics = config.metricsEndpoint ? startRuntimeMetrics() : () => undefined;

  return {
    async shutdown() {
      disableInstrumentations();
      stopDatabaseTelemetry();
      // The last flush still reads the runtime gauges, so their monitor stops after it.
      const stopAll = Promise.allSettled(providers.map((provider) => provider.shutdown())).finally(
        stopRuntimeMetrics,
      );
      const timeout = new Promise<void>((resolve) => {
        setTimeout(resolve, SHUTDOWN_TIMEOUT_MILLIS).unref();
      });

      await Promise.race([stopAll, timeout]);
    },
  };
}

function httpInstrumentations(): Instrumentation[] {
  return [
    // No header or body capture: requests carry passwords, tokens and the session cookie.
    new HttpInstrumentation(),
    // Route handlers only: one span per Express middleware adds noise and no insight.
    new ExpressInstrumentation({
      ignoreLayersType: [ExpressLayerType.MIDDLEWARE, ExpressLayerType.ROUTER],
    }),
  ];
}
