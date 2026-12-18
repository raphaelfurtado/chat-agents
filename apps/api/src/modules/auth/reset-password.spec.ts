import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDatabase, type TestDatabase } from "../../../test/support/test-database";
import { AppModule } from "../../app.module";
import { configureApp } from "../../app.setup";
import { DatabaseService } from "../shared/database/database.service";
import { EmailService } from "../shared/email/email.service";
import type { EmailMessage } from "../shared/email/email.types";
import { hashToken } from "./domain/confirmation-token";
import { users } from "./infrastructure/auth.schema";
import { passwordResetTokens } from "./infrastructure/password-reset-token.schema";
import { sessions } from "./infrastructure/session.schema";

const OLD_PASSWORD = "analytical-engine";
const NEW_PASSWORD = "difference-engine";
const RESET_TOKEN = "reset-token-from-the-email";
const INVALID_LINK = {
  statusCode: 400,
  message: "This password reset link is invalid or has expired.",
};
const ONE_HOUR_MS = 60 * 60 * 1000;

function sessionCookieFrom(setCookie: string[] | string | undefined): string {
  const header = [setCookie ?? []].flat().find((value) => value.startsWith("session="));

  if (!header) {
    throw new Error("No session cookie was set.");
  }

  return header.split(";")[0] ?? "";
}

const validBody = (overrides: Record<string, unknown> = {}) => ({
  token: RESET_TOKEN,
  password: NEW_PASSWORD,
  passwordConfirmation: NEW_PASSWORD,
  ...overrides,
});

describe("POST /api/v1/auth/reset-password", () => {
  let app: INestApplication;
  let database: TestDatabase;
  let oldPasswordHash: string;
  const email = { send: vi.fn<(message: EmailMessage) => Promise<void>>() };

  const resetPassword = (body: unknown) =>
    request(app.getHttpServer())
      .post("/api/v1/auth/reset-password")
      .send(body as object);

  const signIn = (password: string) =>
    request(app.getHttpServer())
      .post("/api/v1/auth/sign-in")
      .send({ email: "ada@example.com", password });

  const getSession = (cookie: string) =>
    request(app.getHttpServer()).get("/api/v1/auth/session").set("Cookie", cookie);

  const seedUser = async () => {
    const [user] = await database.db
      .insert(users)
      .values({
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
        passwordHash: oldPasswordHash,
        confirmedAt: new Date(),
      })
      .returning();

    if (!user) {
      throw new Error("Failed to seed user.");
    }

    return user;
  };

  const seedToken = async (
    userId: string,
    options: { expiresAt?: Date; usedAt?: Date | null; token?: string } = {},
  ) => {
    await database.db.insert(passwordResetTokens).values({
      userId,
      tokenHash: hashToken(options.token ?? RESET_TOKEN),
      expiresAt: options.expiresAt ?? new Date(Date.now() + ONE_HOUR_MS),
      usedAt: options.usedAt ?? null,
    });
  };

  const storedPasswordHash = async (userId: string) => {
    const [user] = await database.db.select().from(users).where(eq(users.id, userId));
    return user?.passwordHash;
  };

  beforeAll(async () => {
    oldPasswordHash = await bcrypt.hash(OLD_PASSWORD, 4);
    database = await createTestDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DatabaseService)
      .useValue({ db: database.db })
      .overrideProvider(EmailService)
      .useValue(email)
      .compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  beforeEach(() => {
    vi.stubEnv("APP_URL", "http://localhost:5173");
    email.send.mockResolvedValue(undefined);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    email.send.mockReset();
    await database.db.delete(users);
  });

  afterAll(async () => {
    await app.close();
    await database.close();
  });

  it("changes the password, uses the token and only the new password signs in", async () => {
    const user = await seedUser();
    await seedToken(user.id);

    const response = await resetPassword(validBody());

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      message: "Your password has been changed. Sign in with your new password.",
    });
    expect(response.headers["set-cookie"]).toBeUndefined();

    const hash = await storedPasswordHash(user.id);
    expect(hash).not.toBe(oldPasswordHash);
    expect(await bcrypt.compare(NEW_PASSWORD, hash ?? "")).toBe(true);

    const [token] = await database.db.select().from(passwordResetTokens);
    expect(token?.usedAt).toBeInstanceOf(Date);

    expect((await signIn(OLD_PASSWORD)).status).toBe(401);
    expect((await signIn(NEW_PASSWORD)).status).toBe(200);
  });

  it("does not create a session", async () => {
    const user = await seedUser();
    await seedToken(user.id);

    await resetPassword(validBody());

    expect(await database.db.select().from(sessions)).toHaveLength(0);
  });

  it.each([
    [
      "passwords do not match",
      validBody({ passwordConfirmation: "something-else" }),
      "passwordConfirmation",
    ],
    [
      "the password is too short",
      validBody({ password: "short", passwordConfirmation: "short" }),
      "password",
    ],
    [
      "the password is longer than 72 bytes",
      validBody({ password: "a".repeat(73), passwordConfirmation: "a".repeat(73) }),
      "password",
    ],
    ["the password is missing", validBody({ password: undefined }), "password"],
    [
      "the confirmation is missing",
      validBody({ passwordConfirmation: undefined }),
      "passwordConfirmation",
    ],
    ["the token is missing", validBody({ token: undefined }), "token"],
    ["the token is blank", validBody({ token: "   " }), "token"],
  ])("answers 400 when %s and keeps the password", async (_case, body, field) => {
    const user = await seedUser();
    await seedToken(user.id);

    const response = await resetPassword(body);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(response.body.errors[field]).toEqual([expect.any(String)]);
    expect(await storedPasswordHash(user.id)).toBe(oldPasswordHash);
    const [token] = await database.db.select().from(passwordResetTokens);
    expect(token?.usedAt).toBeNull();
    expect(email.send).not.toHaveBeenCalled();
  });

  it("explains in en-US when the passwords do not match", async () => {
    await seedUser();

    const response = await resetPassword(validBody({ passwordConfirmation: "something-else" }));

    expect(response.body.errors.passwordConfirmation).toEqual(["Passwords do not match"]);
  });

  it.each([
    ["unknown", { token: "unknown-token" }],
    ["expired", { expiresAt: new Date(Date.now() - 1000) }],
    ["already used", { usedAt: new Date() }],
  ])("answers 400 for an %s token and keeps the password", async (_case, options) => {
    const user = await seedUser();
    await seedToken(user.id, "token" in options ? {} : options);

    const response = await resetPassword(
      validBody("token" in options ? { token: options.token } : {}),
    );

    expect(response.status).toBe(400);
    expect(response.body).toEqual(INVALID_LINK);
    expect(await storedPasswordHash(user.id)).toBe(oldPasswordHash);
    expect(email.send).not.toHaveBeenCalled();
  });

  it("accepts the same token only once", async () => {
    const user = await seedUser();
    await seedToken(user.id);

    const first = await resetPassword(validBody());
    const second = await resetPassword(
      validBody({ password: "another-password", passwordConfirmation: "another-password" }),
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(400);
    expect(second.body).toEqual(INVALID_LINK);
    expect(await bcrypt.compare(NEW_PASSWORD, (await storedPasswordHash(user.id)) ?? "")).toBe(
      true,
    );
  });

  it("signs out every active session of the person", async () => {
    const user = await seedUser();
    const signedIn = await signIn(OLD_PASSWORD);
    const cookie = sessionCookieFrom(signedIn.headers["set-cookie"]);
    expect((await getSession(cookie)).status).toBe(200);
    await seedToken(user.id);

    const response = await resetPassword(validBody());

    expect(response.status).toBe(200);
    expect((await getSession(cookie)).status).toBe(401);
    const active = (await database.db.select().from(sessions)).filter(
      (session) => session.revokedAt === null,
    );
    expect(active).toHaveLength(0);
  });

  it("emails the person that the password was changed", async () => {
    const user = await seedUser();
    await seedToken(user.id);

    await resetPassword(validBody());

    expect(email.send).toHaveBeenCalledOnce();
    const message = email.send.mock.calls[0]?.[0];
    expect(message?.to).toBe("ada@example.com");
    expect(message?.category).toBe("password-changed");
    expect(message?.subject).toBe("Your chat-agents password was changed");
    expect(message?.text).toContain("Hi Ada,");
    expect(message?.text).not.toContain(NEW_PASSWORD);
    expect(message?.html).not.toContain(NEW_PASSWORD);
    expect(message?.text).toContain("http://localhost:5173/auth/sign-in");
    expect(message?.text).toContain("http://localhost:5173/auth/forgot-password");
  });

  it("keeps the new password when the success email fails", async () => {
    const user = await seedUser();
    await seedToken(user.id);
    email.send.mockRejectedValue(new Error("provider down"));

    const response = await resetPassword(validBody());

    expect(response.status).toBe(200);
    expect(await bcrypt.compare(NEW_PASSWORD, (await storedPasswordHash(user.id)) ?? "")).toBe(
      true,
    );
  });
});
