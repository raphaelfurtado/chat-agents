import "reflect-metadata";
import { createHash } from "node:crypto";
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
import { accountConfirmationTokens, users } from "./infrastructure/auth.schema";

const GENERIC_RESPONSE = {
  message: "If this email can be used, you will receive a confirmation link shortly.",
};

const validPayload = {
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
  password: "analytical-engine",
  passwordConfirmation: "analytical-engine",
};

describe("POST /api/v1/auth/sign-up", () => {
  let app: INestApplication;
  let database: TestDatabase;
  const email = { send: vi.fn<(message: EmailMessage) => Promise<void>>() };

  const signUp = (body: Record<string, unknown>) =>
    request(app.getHttpServer()).post("/api/v1/auth/sign-up").send(body);

  const findUser = async (address: string) => {
    const [user] = await database.db.select().from(users).where(eq(users.email, address));
    return user;
  };

  const sentLink = (): string => {
    const [message] = email.send.mock.calls[0] ?? [];
    const link = message?.text.match(/https?:\/\/\S+\/auth\/confirm-account\?token=\S+/)?.[0];

    if (!link) {
      throw new Error("No confirmation link was sent.");
    }

    return link;
  };

  beforeAll(async () => {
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

  it("accepts a new email and stores an unconfirmed user with a bcrypt hash and a 24h token", async () => {
    const before = Date.now();
    const response = await signUp(validPayload);

    expect(response.status).toBe(202);
    expect(response.body).toEqual(GENERIC_RESPONSE);

    const user = await findUser("ada@example.com");
    expect(user).toMatchObject({ firstName: "Ada", lastName: "Lovelace", confirmedAt: null });
    expect(user?.passwordHash).not.toBe(validPayload.password);
    expect(await bcrypt.compare(validPayload.password, user?.passwordHash ?? "")).toBe(true);

    const tokens = await database.db.select().from(accountConfirmationTokens);
    expect(tokens).toHaveLength(1);
    expect(tokens[0]?.userId).toBe(user?.id);
    expect(tokens[0]?.usedAt).toBeNull();
    const ttl = (tokens[0]?.expiresAt.getTime() ?? 0) - before;
    expect(ttl).toBeGreaterThanOrEqual(24 * 60 * 60 * 1000);
    expect(ttl).toBeLessThan(24 * 60 * 60 * 1000 + 60_000);
  });

  it("emails a confirmation link whose token is stored only as a hash", async () => {
    await signUp(validPayload);

    expect(email.send).toHaveBeenCalledOnce();
    const [message] = email.send.mock.calls[0] ?? [];
    expect(message?.to).toBe("ada@example.com");
    expect(message?.category).toBe("account-confirmation");

    const link = new URL(sentLink());
    expect(`${link.origin}${link.pathname}`).toBe("http://localhost:5173/auth/confirm-account");
    expect(message?.html).toContain(link.toString().replaceAll("&", "&amp;"));

    const token = link.searchParams.get("token") ?? "";
    const [stored] = await database.db.select().from(accountConfirmationTokens);
    expect(stored?.tokenHash).not.toBe(token);
    expect(stored?.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
  });

  it("normalizes the email before storing it", async () => {
    await signUp({ ...validPayload, email: "  Ada@Example.COM " });

    expect(await findUser("ada@example.com")).toBeDefined();
    expect(email.send.mock.calls[0]?.[0].to).toBe("ada@example.com");
  });

  it.each([
    [
      "password confirmation differs",
      { passwordConfirmation: "different-password" },
      "passwordConfirmation",
    ],
    ["first name is missing", { firstName: undefined }, "firstName"],
    ["last name is blank", { lastName: "   " }, "lastName"],
    ["email is invalid", { email: "not-an-email" }, "email"],
    [
      "password is shorter than 8 characters",
      { password: "short", passwordConfirmation: "short" },
      "password",
    ],
  ])("rejects with 400 when %s and stores nothing", async (_case, override, field) => {
    const response = await signUp({ ...validPayload, ...override });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(response.body.errors[field]).toEqual([expect.any(String)]);
    expect(await database.db.select().from(users)).toHaveLength(0);
    expect(email.send).not.toHaveBeenCalled();
  });

  it("answers an existing email exactly like a new one without changing the account or emailing", async () => {
    const first = await signUp(validPayload);
    const original = await findUser("ada@example.com");
    email.send.mockClear();

    const second = await signUp({
      ...validPayload,
      firstName: "Someone",
      email: "ADA@example.com",
      password: "another-password",
      passwordConfirmation: "another-password",
    });

    expect(second.status).toBe(first.status);
    expect(second.body).toEqual(first.body);
    expect(await findUser("ada@example.com")).toEqual(original);
    expect(await database.db.select().from(accountConfirmationTokens)).toHaveLength(1);
    expect(email.send).not.toHaveBeenCalled();
  });

  it("does not email an existing account that is already confirmed", async () => {
    await signUp(validPayload);
    await database.db.update(users).set({ confirmedAt: new Date() });
    email.send.mockClear();

    const response = await signUp(validPayload);

    expect(response.status).toBe(202);
    expect(response.body).toEqual(GENERIC_RESPONSE);
    expect(email.send).not.toHaveBeenCalled();
  });

  it("keeps a single account when the same email signs up concurrently", async () => {
    const responses = await Promise.all([signUp(validPayload), signUp(validPayload)]);

    expect(responses.map((response) => response.status)).toEqual([202, 202]);
    expect(await database.db.select().from(users)).toHaveLength(1);
    expect(email.send).toHaveBeenCalledOnce();
  });

  it("still accepts the sign-up when the email provider fails", async () => {
    email.send.mockRejectedValue(new Error("provider down"));

    const response = await signUp(validPayload);

    expect(response.status).toBe(202);
    expect(await findUser("ada@example.com")).toBeDefined();
  });
});
