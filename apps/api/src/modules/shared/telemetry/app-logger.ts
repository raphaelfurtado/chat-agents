import { ConsoleLogger, type LogLevel } from "@nestjs/common";
import { type AnyValue, logs, SeverityNumber } from "@opentelemetry/api";

const INSTRUMENTATION_SCOPE = "chat-agents-api";

const SEVERITY: Record<LogLevel, { number: SeverityNumber; text: string }> = {
  verbose: { number: SeverityNumber.TRACE, text: "TRACE" },
  debug: { number: SeverityNumber.DEBUG, text: "DEBUG" },
  log: { number: SeverityNumber.INFO, text: "INFO" },
  warn: { number: SeverityNumber.WARN, text: "WARN" },
  error: { number: SeverityNumber.ERROR, text: "ERROR" },
  fatal: { number: SeverityNumber.FATAL, text: "FATAL" },
};

/** Keys never exported, whatever a caller logs: credentials, tokens and personal data. */
const SENSITIVE_KEY = /password|token|secret|cookie|authorization|email/i;
const EMAIL_ADDRESS = /[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+/g;

function exportableValue(value: unknown): string | number | boolean {
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  const text = typeof value === "string" ? value : JSON.stringify(value);
  return (text ?? String(value)).replace(EMAIL_ADDRESS, "[email]");
}

/**
 * The API's Nest logger: prints to the console exactly like the default logger and also emits
 * every message as an OpenTelemetry log record. Records carry the severity, the Nest context
 * and the active trace/span, so Loki links each line to its trace in Tempo.
 *
 * Structured messages (`{ event, reason, userId }`) keep their fields as record attributes and
 * use `event` as the body. Sensitive keys are dropped and email addresses masked before export.
 * Without a registered LoggerProvider the OpenTelemetry calls are no-ops.
 */
export class AppLogger extends ConsoleLogger {
  private readonly otelLogger = logs.getLogger(INSTRUMENTATION_SCOPE);

  protected override printMessages(
    messages: unknown[],
    context = "",
    logLevel: LogLevel = "log",
    writeStreamType?: "stdout" | "stderr",
    errorStack?: unknown,
    params?: Record<string, unknown>,
  ): void {
    super.printMessages(messages, context, logLevel, writeStreamType, errorStack, params);

    for (const message of messages) {
      this.emit(message, context, logLevel, errorStack);
    }
  }

  private emit(message: unknown, context: string, logLevel: LogLevel, errorStack: unknown): void {
    const attributes: Record<string, AnyValue> = {};
    let body: string;

    if (context) {
      attributes.context = context;
    }

    if (message !== null && typeof message === "object" && !(message instanceof Error)) {
      for (const [key, value] of Object.entries(message)) {
        if (value !== undefined && !SENSITIVE_KEY.test(key)) {
          attributes[key] = exportableValue(value);
        }
      }
      const event = (message as { event?: unknown }).event;
      body = typeof event === "string" ? event : JSON.stringify(attributes);
    } else {
      body = exportableValue(message instanceof Error ? message.message : message).toString();
    }

    if (typeof errorStack === "string" && errorStack) {
      attributes["exception.stacktrace"] = errorStack;
    }

    const severity = SEVERITY[logLevel];
    this.otelLogger.emit({
      severityNumber: severity.number,
      severityText: severity.text,
      body,
      attributes,
    });
  }
}
