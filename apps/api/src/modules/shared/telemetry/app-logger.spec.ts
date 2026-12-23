import { context, logs, SeverityNumber, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import {
  InMemoryLogRecordExporter,
  LoggerProvider,
  SimpleLogRecordProcessor,
} from "@opentelemetry/sdk-logs";
import { TracerProvider } from "@opentelemetry/sdk-trace";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppLogger } from "./app-logger";

describe("AppLogger", () => {
  const exporter = new InMemoryLogRecordExporter();
  const loggerProvider = new LoggerProvider({
    processors: [new SimpleLogRecordProcessor({ exporter })],
  });
  const tracerProvider = new TracerProvider();
  let logger: AppLogger;

  beforeAll(() => {
    context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
    logs.setGlobalLoggerProvider(loggerProvider);
  });

  afterAll(() => {
    logs.disable();
    context.disable();
  });

  beforeEach(() => {
    exporter.reset();
    logger = new AppLogger();
    // Keep the test output clean; the console behaviour is asserted separately.
    vi.spyOn(process.stdout, "write").mockReturnValue(true);
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
  });

  /** Exports are asynchronous, even with the simple processor. */
  const records = async () => {
    await loggerProvider.forceFlush();
    return exporter.getFinishedLogRecords();
  };

  it("keeps printing to the console", () => {
    logger.log("API listening", "Bootstrap");

    expect(process.stdout.write).toHaveBeenCalledWith(expect.stringContaining("API listening"));
  });

  it("emits structured messages with their fields as attributes and the event as body", async () => {
    logger.warn({ event: "auth.sign_in.failed", reason: "invalid_credentials" }, "SignInUseCase");

    const emitted = await records();
    expect(emitted).toHaveLength(1);
    expect(emitted[0]?.body).toBe("auth.sign_in.failed");
    expect(emitted[0]?.severityNumber).toBe(SeverityNumber.WARN);
    expect(emitted[0]?.severityText).toBe("WARN");
    expect(emitted[0]?.attributes).toEqual({
      context: "SignInUseCase",
      event: "auth.sign_in.failed",
      reason: "invalid_credentials",
    });
  });

  it("maps every Nest level to an OpenTelemetry severity", async () => {
    logger.log("a", "Ctx");
    logger.error("b", undefined, "Ctx");
    logger.debug("c", "Ctx");
    logger.verbose("d", "Ctx");
    logger.fatal("e", undefined, "Ctx");

    expect((await records()).map((record) => [record.body, record.severityText])).toEqual([
      ["a", "INFO"],
      ["b", "ERROR"],
      ["c", "DEBUG"],
      ["d", "TRACE"],
      ["e", "FATAL"],
    ]);
  });

  it("records the stack of errors", async () => {
    logger.error("Unhandled failure", "Error: boom\n    at x.ts:1:1", "ExceptionsHandler");

    expect((await records())[0]?.attributes).toMatchObject({
      context: "ExceptionsHandler",
      "exception.stacktrace": "Error: boom\n    at x.ts:1:1",
    });
  });

  it("serialises nested values and drops sensitive keys and email addresses", async () => {
    logger.log(
      {
        event: "email.sent",
        meta: { count: 2 },
        password: "analytical-engine",
        sessionToken: "raw-token",
        reason: "Rejected recipient ada@example.com",
      },
      "EmailService",
    );

    const attributes = (await records())[0]?.attributes ?? {};
    expect(attributes.meta).toBe('{"count":2}');
    expect(attributes).not.toHaveProperty("password");
    expect(attributes).not.toHaveProperty("sessionToken");
    expect(attributes.reason).toBe("Rejected recipient [email]");
  });

  it("masks emails in the message of a stack and keeps its frames", async () => {
    const frame = "\n    at run (C:/node_modules/.bun/@nestjs+core@12.7.2/router.js:6:17)";
    logger.error("Failed", `Error: no user ada@example.com${frame}`, "ExceptionsHandler");

    expect((await records())[0]?.attributes["exception.stacktrace"]).toBe(
      `Error: no user [email]${frame}`,
    );
  });

  it("drops the query values that Drizzle puts in error messages and stacks", async () => {
    const message =
      'Failed query: insert into "users" values ($1, $2)\nparams: ada@example.com,Ada\nLovelace,$2b$hash';
    logger.error(message, `Error: ${message}\n    at repository.ts:1:1`, "ExceptionsHandler");
    const cause = Object.assign(new Error("Key (email)=(ada@example.com)"), { code: "23505" });
    logger.error(new Error(message, { cause }), undefined, "ExceptionsHandler");

    const exported = await records();
    const redacted = 'Failed query: insert into "users" values ($1, $2)\nparams: [redacted]';
    expect(exported.map((record) => record.body)).toEqual([redacted, redacted]);
    expect(exported[0]?.attributes["exception.stacktrace"]).toBe(
      `Error: ${redacted}\n    at repository.ts:1:1`,
    );
    expect(exported[1]?.attributes["exception.cause"]).toBe("23505");
    expect(exported[1]?.attributes["exception.stacktrace"]).toContain(redacted);
    expect(JSON.stringify(exported[1]?.attributes)).not.toMatch(/ada@|Lovelace|hash/);
  });

  it("links the record to the active span", async () => {
    const span = tracerProvider.getTracer("test").startSpan("request");

    context.with(trace.setSpan(context.active(), span), () => {
      logger.log({ event: "auth.sign_out" }, "SignOutUseCase");
    });
    span.end();

    const [record] = await records();
    expect(record?.spanContext?.traceId).toBe(span.spanContext().traceId);
    expect(record?.spanContext?.spanId).toBe(span.spanContext().spanId);
  });
});
