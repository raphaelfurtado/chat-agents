import { monitorEventLoopDelay, performance } from "node:perf_hooks";
import { metrics } from "@opentelemetry/api";

const NANOS_PER_SECOND = 1e9;
const MICROS_PER_MILLI = 1e3;

/**
 * Reports the health of the Node.js process on every metric export: uptime, CPU, memory and event
 * loop. A missing `process.uptime` series is how the dashboards and alerts know the API is down.
 *
 * Call it after the global MeterProvider is registered.
 *
 * @returns a function that stops the event loop monitor.
 */
export function startRuntimeMetrics(): () => void {
  const meter = metrics.getMeter("chat-agents-api");
  const eventLoopDelay = monitorEventLoopDelay({ resolution: 10 });
  let lastCpu = process.cpuUsage();
  let lastCpuAt = performance.now();
  let lastLoop = performance.eventLoopUtilization();

  eventLoopDelay.enable();

  meter
    .createObservableGauge("process.uptime", {
      description: "Seconds since the API process started.",
      unit: "s",
    })
    .addCallback((result) => result.observe(process.uptime()));

  meter
    .createObservableGauge("process.cpu.utilization", {
      description: "CPU time over wall time since the last export; 1 is one full core.",
      unit: "1",
    })
    .addCallback((result) => {
      const cpu = process.cpuUsage();
      const now = performance.now();
      const usedMicros = cpu.user - lastCpu.user + (cpu.system - lastCpu.system);

      result.observe(usedMicros / ((now - lastCpuAt) * MICROS_PER_MILLI));
      lastCpu = cpu;
      lastCpuAt = now;
    });

  meter
    .createObservableGauge("process.memory.usage", {
      description: "Memory of the API process: resident set, V8 heap in use and V8 heap reserved.",
      unit: "By",
    })
    .addCallback((result) => {
      const { rss, heapUsed, heapTotal } = process.memoryUsage();
      result.observe(rss, { type: "rss" });
      result.observe(heapUsed, { type: "heap_used" });
      result.observe(heapTotal, { type: "heap_total" });
    });

  meter
    .createObservableGauge("nodejs.eventloop.delay.p99", {
      description: "99th percentile of the event loop delay since the last export.",
      unit: "s",
    })
    .addCallback((result) => {
      result.observe(eventLoopDelay.percentile(99) / NANOS_PER_SECOND);
      eventLoopDelay.reset();
    });

  meter
    .createObservableGauge("nodejs.eventloop.utilization", {
      description: "Share of time the event loop was busy since the last export.",
      unit: "1",
    })
    .addCallback((result) => {
      const loop = performance.eventLoopUtilization();
      result.observe(performance.eventLoopUtilization(loop, lastLoop).utilization);
      lastLoop = loop;
    });

  return () => eventLoopDelay.disable();
}
