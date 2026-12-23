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
/** Drizzle appends the query values (emails, hashes) to its error messages, up to the stack. */
const QUERY_PARAMS = /(Failed query: [\s\S]*?\nparams: )[\s\S]*?(?=\n\s+at |$)/g;

/** Redacts a stack but keeps its frames: package paths such as `core@12.7.2` look like emails. */
function redactStack(stack: string): string {
  return stack
    .replace(QUERY_PARAMS, "$1[redacted]")
    .replace(/^(?!\s+at ).*$/gm, (line) => line.replace(EMAIL_ADDRESS, "[email]"));
}

/** What caused an error: its code when it has one, since driver messages can quote row values. */
function causeOf(error: Error): string | undefined {
  if (!(error.cause instanceof Error)) {
    return undefined;
  }

  const { code } = error.cause as { code?: unknown };
  return typeof code === "string" ? code : redact(error.cause.message);
}

function redact(text: string): string {
  return text.replace(QUERY_PARAMS, "$1[redacted]").replace(EMAIL_ADDRESS, "[email]");
}

function exportableValue(value: unknown): string | number | boolean {
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  const text = typeof value === "string" ? value : JSON.stringify(value);
  return redact(text ?? String(value));
}

/**
 * The API's Nest logger: prints to the console exactly like the default logger and also emits
 * every message as an OpenTelemetry log record. Records carry the severity, the Nest context
 * and the active trace/span, so Loki links each line to its trace in Tempo.
 *
 * Structured messages (`{ event, reason, userId }`) keep their fields as record attributes and
 * use `event` as the body. Sensitive keys are dropped, and email addresses and query
 * values masked, before export.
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

    const stack = message instanceof Error ? message.stack : errorStack;
    if (typeof stack === "string" && stack) {
      attributes["exception.stacktrace"] = redactStack(stack);
    }

    const cause = message instanceof Error ? causeOf(message) : undefined;
    if (cause) {
      attributes["exception.cause"] = cause;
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
