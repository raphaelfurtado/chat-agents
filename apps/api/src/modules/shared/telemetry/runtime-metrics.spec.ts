import { metrics } from "@opentelemetry/api";
import {
  AggregationTemporality,
  InMemoryMetricExporter,
  MeterProvider,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startRuntimeMetrics } from "./runtime-metrics";

describe("startRuntimeMetrics", () => {
  const exporter = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
  const meterProvider = new MeterProvider({
    readers: [new PeriodicExportingMetricReader({ exporter, exportIntervalMillis: 60_000 })],
  });
  let stop: () => void;

  beforeAll(() => {
    metrics.setGlobalMeterProvider(meterProvider);
    stop = startRuntimeMetrics();
  });

  afterAll(async () => {
    stop();
    metrics.disable();
    await meterProvider.shutdown();
  });

  it("reports uptime, CPU, memory and event loop with finite values", async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
    await meterProvider.forceFlush();

    const values = Object.fromEntries(
      exporter
        .getMetrics()
        .flatMap((resource) => resource.scopeMetrics)
        .flatMap((scope) => scope.metrics)
        .map((metric) => [metric.descriptor.name, metric.dataPoints.map((point) => point.value)]),
    );

    expect(Object.keys(values).toSorted()).toEqual([
      "nodejs.eventloop.delay.p99",
      "nodejs.eventloop.utilization",
      "process.cpu.utilization",
      "process.memory.usage",
      "process.uptime",
    ]);
    expect(values["process.memory.usage"]).toHaveLength(3);
    for (const value of Object.values(values).flat()) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(Number.POSITIVE_INFINITY);
    }
  });
});
