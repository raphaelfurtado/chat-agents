import { register, supportsSyncHooks } from "import-in-the-middle/register-hooks.mjs";
import { resolveTelemetryConfig } from "./modules/shared/telemetry/telemetry-config";
import { startTelemetry } from "./modules/shared/telemetry/telemetry";

/**
 * Starts OpenTelemetry before anything else is loaded. `main.ts` imports this file first, so
 * the HTTP and Express instrumentations patch those modules before Nest requires them.
 * Telemetry stays off unless an `OTEL_EXPORTER_OTLP_*_ENDPOINT` variable is set.
 */
const config = resolveTelemetryConfig(process.env);

if (config) {
  // Nest 12 is ESM and `import`s Express, which `require` hooks never see. The synchronous ESM
  // loader hook lets the Express instrumentation patch it, so spans and metrics carry the route.
  if (supportsSyncHooks()) {
    register({ include: ["express"] });
  } else {
    console.warn(
      `OpenTelemetry: Node.js ${process.version} cannot run synchronous ESM hooks; HTTP spans ` +
        "and metrics will not carry http.route. Use Node.js 24.11.1 or later.",
    );
  }

  const telemetry = startTelemetry(config);

  // Listening to these signals replaces Node's default exit, so the process exits explicitly
  // once the last batches are flushed (or the flush times out).
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      void telemetry.shutdown().finally(() => process.exit(0));
    });
  }
}
