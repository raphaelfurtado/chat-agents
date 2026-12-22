import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { context, logs, metrics } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import {
  InMemoryLogRecordExporter,
  LoggerProvider,
  type ReadableLogRecord,
  SimpleLogRecordProcessor,
} from "@opentelemetry/sdk-logs";
import {
  AggregationTemporality,
  InMemoryMetricExporter,
  MeterProvider,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDatabase, type TestDatabase } from "../../../test/support/test-database";
import { AppModule } from "../../app.module";
import { configureApp } from "../../app.setup";
import { DatabaseService } from "../shared/database/database.service";
import { EmailService } from "../shared/email/email.service";
import type { EmailMessage } from "../shared/email/email.types";
import { AppLogger } from "../shared/telemetry/app-logger";

const EMAIL = "ada@example.com";
const PASSWORD = "analytical-engine";
const NEW_PASSWORD = "difference-engine";

/**
 * Runs every auth flow against the real AuthMetrics and AppLogger, with OpenTelemetry exporting
 * to memory, and checks what would reach Mimir and Loki: the auth.events counts and the absence
 * of credentials, tokens and personal data.
 */
describe("auth observability", () => {
  let app: INestApplication;
  let database: TestDatabase;
  const email = { send: vi.fn<(message: EmailMessage) => Promise<void>>() };
  const logExporter = new InMemoryLogRecordExporter();
  const loggerProvider = new LoggerProvider({
    processors: [new SimpleLogRecordProcessor({ exporter: logExporter })],
  });
  const metricExporter = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
  const meterProvider = new MeterProvider({
    readers: [
      new PeriodicExportingMetricReader({ exporter: metricExporter, exportIntervalMillis: 60_000 }),
    ],
  });
  /** Every secret the flows handle; none of them may be exported. */
  const secrets = new Set<string>([EMAIL, PASSWORD, NEW_PASSWORD]);

  const api = () => request(app.getHttpServer());

  /** Calls an auth endpoint; setup runs outside a test, so a wrong status throws instead. */
  const post = async (path: string, body: object, status: number, cookie?: string) => {
    const call = api().post(`/api/v1/auth/${path}`);
    const response = await (cookie ? call.set("Cookie", cookie) : call).send(body);

    if (response.status !== status) {
      throw new Error(`POST ${path} answered ${response.status}, expected ${status}.`);
    }

    return response;
  };

  const linkToken = (path: string): string => {
    const message = email.send.mock.calls.at(-1)?.[0];
    const pattern = new RegExp(`https?://\\S+${path}\\?token=(\\S+)`);
    const token = message?.text.match(pattern)?.[1];

    if (!token) {
      throw new Error(`No ${path} link was emailed.`);
    }

    secrets.add(token);
    return decodeURIComponent(token);
  };

  const sessionCookie = (setCookie: string[] | string | undefined): string => {
    const cookie = [setCookie ?? []].flat().find((value) => value.startsWith("session="));
    const pair = cookie?.split(";")[0];

    if (!pair) {
      throw new Error("No session cookie was set.");
    }

    secrets.add(pair.slice("session=".length));
    return pair;
  };

  const authEventCounts = async (): Promise<Record<string, number>> => {
    await meterProvider.forceFlush();
    const counts: Record<string, number> = {};

    for (const resourceMetrics of metricExporter.getMetrics()) {
      for (const scope of resourceMetrics.scopeMetrics) {
        for (const metric of scope.metrics) {
          if (metric.descriptor.name !== "auth.events") continue;

          for (const point of metric.dataPoints) {
            const { event, outcome, reason } = point.attributes;
            const key = [event, outcome, reason].filter(Boolean).join("/");
            counts[key] = point.value as number;
          }
        }
      }
    }

    return counts;
  };

  const exportedLogs = async (): Promise<ReadableLogRecord[]> => {
    await loggerProvider.forceFlush();
    return logExporter.getFinishedLogRecords();
  };

  beforeAll(async () => {
    vi.stubEnv("APP_URL", "http://localhost:5173");
    context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
    logs.setGlobalLoggerProvider(loggerProvider);
    metrics.setGlobalMeterProvider(meterProvider);
    vi.spyOn(process.stdout, "write").mockReturnValue(true);
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
    email.send.mockResolvedValue(undefined);

    database = await createTestDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DatabaseService)
      .useValue({ db: database.db })
      .overrideProvider(EmailService)
      .useValue(email)
      .compile();
    app = configureApp(moduleRef.createNestApplication());
    app.useLogger(new AppLogger());
    await app.init();

    // Every flow, in order, with the failures the dashboard breaks down by reason.
    const signUpBody = {
      firstName: "Ada",
      lastName: "Lovelace",
      email: EMAIL,
      password: PASSWORD,
      passwordConfirmation: PASSWORD,
    };
    await post("sign-up", signUpBody, 202);
    await post("sign-up", signUpBody, 202);
    const confirmationToken = linkToken("/auth/confirm-account");

    await post("sign-in", { email: EMAIL, password: PASSWORD }, 403);
    await post("confirm-account", { token: "not-a-token" }, 400);
    const confirmed = await post("confirm-account", { token: confirmationToken }, 200);
    sessionCookie(confirmed.headers["set-cookie"]);

    secrets.add("not-the-password");
    await post("sign-in", { email: EMAIL, password: "not-the-password" }, 401);
    const signedIn = await post("sign-in", { email: EMAIL, password: PASSWORD }, 200);
    await post("sign-out", {}, 204, sessionCookie(signedIn.headers["set-cookie"]));

    secrets.add("nobody@example.com");
    await post("forgot-password", { email: "nobody@example.com" }, 202);
    await post("forgot-password", { email: EMAIL }, 202);
    const resetToken = linkToken("/auth/reset-password");

    const resetBody = { password: NEW_PASSWORD, passwordConfirmation: NEW_PASSWORD };
    await post("reset-password", { ...resetBody, token: "nope-token" }, 400);
    await post("reset-password", { ...resetBody, token: resetToken }, 200);
  });

  afterAll(async () => {
    await app.close();
    await database.close();
    logs.disable();
    metrics.disable();
    context.disable();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("counts every auth event by outcome and reason", async () => {
    expect(await authEventCounts()).toEqual({
      "sign_up/success": 1,
      "sign_up/failure/email_already_registered": 1,
      "sign_in/failure/unconfirmed": 1,
      "confirm_account/failure/invalid_token": 1,
      "confirm_account/success": 1,
      "sign_in/failure/invalid_credentials": 1,
      "sign_in/success": 1,
      "sign_out/success": 1,
      "forgot_password/failure/unknown_email": 1,
      "forgot_password/success": 1,
      "reset_password/failure/invalid_token": 1,
      "reset_password/success": 1,
    });
  });

  it("exports the structured auth logs with their context", async () => {
    const events = (await exportedLogs()).map((record) => [record.attributes.context, record.body]);

    expect(events).toEqual(
      expect.arrayContaining([
        ["SignUpUseCase", "auth.sign_up.user_created"],
        ["ConfirmAccountUseCase", "auth.confirm_account.confirmed"],
        ["SignInUseCase", "auth.sign_in.failed"],
        ["SignInUseCase", "auth.sign_in.succeeded"],
        ["SignOutUseCase", "auth.sign_out"],
        ["RequestPasswordResetUseCase", "auth.forgot_password.token_issued"],
        ["ResetPasswordUseCase", "auth.reset_password.succeeded"],
      ]),
    );
  });

  it("never exports credentials, tokens, cookies or email addresses", async () => {
    await authEventCounts();
    const exported = JSON.stringify({
      logs: (await exportedLogs()).map((record) => ({
        body: record.body,
        attributes: record.attributes,
      })),
      metrics: metricExporter
        .getMetrics()
        .flatMap((resource) => resource.scopeMetrics)
        .flatMap((scope) => scope.metrics)
        .flatMap((metric) => metric.dataPoints.map((point) => point.attributes)),
    });

    expect(secrets.size).toBeGreaterThan(5);
    for (const secret of secrets) {
      expect(exported).not.toContain(secret);
    }
    expect(exported).not.toMatch(/[^\s@"]+@[^\s@"]+\.[a-z]+/i);
  });
});
